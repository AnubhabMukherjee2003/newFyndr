#!/usr/bin/env bash
set -uo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
BACKEND_DIR=$(cd "$SCRIPT_DIR/.." && pwd)
cd "$BACKEND_DIR" || exit 1

TIMESTAMP=$(date +%Y%m%d-%H%M%S)
LOG_DIR="$SCRIPT_DIR/logs"
LOG_FILE="$LOG_DIR/scenario-$TIMESTAMP.log"
COOKIE_JAR=$(mktemp)
mkdir -p "$LOG_DIR"

TOTAL=0
PASSED=0
FAILED=0
SKIPPED=0
CLEANUP_STARTED=0
CLEANUP_OK=0

exec > >(tee -a "$LOG_FILE") 2>&1

log() { printf '\n[%s] %s\n' "$(date -Iseconds)" "$1"; }

redact_json() {
  if command -v jq >/dev/null 2>&1 && jq -e . >/dev/null 2>&1 <<<"${1:-}"; then
    jq 'walk(if type == "object" then with_entries(if (.key|ascii_downcase|test("password|token|cookie|hash|secret")) then .value="[REDACTED]" else . end) else . end)' <<<"$1"
  else
    printf '%s\n' "${1:-[non-JSON]}"
  fi
}

skip_check() {
  SKIPPED=$((SKIPPED + 1)); TOTAL=$((TOTAL + 1));
  printf 'SKIP  %s\n' "$1"
}

check_status() {
  local name=$1 expected=$2 actual=$3
  TOTAL=$((TOTAL + 1))
  local matched=false
  if [[ "$expected" == "4xx" && "$actual" =~ ^4[0-9][0-9]$ ]]; then matched=true
  elif [[ "$expected" == "2xx" && "$actual" =~ ^2[0-9][0-9]$ ]]; then matched=true
  elif [[ "$actual" == "$expected" ]]; then matched=true
  fi
  if [[ "$matched" == true ]]; then
    PASSED=$((PASSED + 1)); printf 'PASS  %s (HTTP %s)\n' "$name" "$actual"
  else
    FAILED=$((FAILED + 1)); printf 'FAIL  %s (expected %s, got %s)\n' "$name" "$expected" "$actual"
  fi
}

check_jq() {
  local name=$1 response=$2
  shift 2
  TOTAL=$((TOTAL + 1))
  if jq -e "$@" >/dev/null 2>&1 <<<"$response"; then
    PASSED=$((PASSED + 1)); printf 'PASS  %s\n' "$name"
  else
    FAILED=$((FAILED + 1)); printf 'FAIL  %s\n' "$name"
  fi
}

api_request() {
  local step=$1 name=$2 method=$3 url=$4 token=${5:-} body=${6:-}
  local response_file headers_file status
  response_file=$(mktemp)
  headers_file=$(mktemp)

  log "$step $name"
  printf 'Request: %s %s\n' "$method" "$url"

  local curl_args=(-sS -c "$COOKIE_JAR" -b "$COOKIE_JAR" -D "$headers_file" -o "$response_file" -w '%{http_code}' -X "$method")
  curl_args+=(-H 'Accept: application/json')
  if [[ -n "$token" ]]; then
    curl_args+=(-H "Authorization: Bearer $token")
  fi
  if [[ -n "$body" ]]; then
    curl_args+=(-H 'Content-Type: application/json' --data "$body")
  fi

  status=$(curl "${curl_args[@]}" "$url")
  LAST_STATUS=$status
  LAST_BODY=$(cat "$response_file")

  printf 'Request headers:\n'
  if [[ -n "$token" ]]; then printf '  Authorization: Bearer [REDACTED]\n'; fi
  if [[ -n "$body" ]]; then printf 'Request JSON:\n'; redact_json "$body"; fi

  printf 'HTTP status: %s\n' "$status"
  if [[ -s "$headers_file" ]]; then
    printf 'Response headers:\n'
    sed -E 's/^[Ss]et-[Cc]ookie:.*/Set-Cookie: [REDACTED]/I' "$headers_file" | sed '/^$/d'
  fi
  printf 'Response JSON:\n'
  redact_json "$LAST_BODY"

  rm -f "$response_file" "$headers_file"
}

cleanup() {
  local rc=$?
  trap - EXIT INT TERM
  if [[ "$CLEANUP_STARTED" -eq 1 && -n "${DATABASE_URL:-}" ]]; then
    log "Cleanup: removing only QA-prefixed records"
    if psql "${DIRECT_URL:-$DATABASE_URL}" -v ON_ERROR_STOP=1 -v test_admin_email="${SEED_ADMIN_MAIL:-test-admin@finder.local}" -f "$SCRIPT_DIR/cleanup.sql" >>"$LOG_FILE" 2>&1; then
      CLEANUP_OK=1
      printf 'CLEANUP_PASS\n'
    else
      printf 'CLEANUP_FAIL\n'
    fi
  else
    printf 'CLEANUP_SKIPPED_NOT_STARTED\n'
  fi

  rm -f "$COOKIE_JAR"
  log "Summary"
  printf 'Total checks: %d\nPassed: %d\nFailed: %d\nSkipped: %d\nCleanup: %s\nLog: %s\n' \
    "$TOTAL" "$PASSED" "$FAILED" "$SKIPPED" \
    "$([[ "$CLEANUP_OK" -eq 1 ]] && echo PASS || echo FAIL/SKIPPED)" "$LOG_FILE"

  if [[ "$FAILED" -gt 0 || ( "$CLEANUP_STARTED" -eq 1 && "$CLEANUP_OK" -ne 1 ) ]]; then
    exit 1
  fi
  exit "$rc"
}
trap cleanup EXIT INT TERM

log "Finder backend end-to-end scenario"
printf 'Log file: %s\n' "$LOG_FILE"

for tool in curl jq psql node npm; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    printf 'FATAL: required tool missing: %s\n' "$tool"; exit 1
  fi
done

if [[ "${ALLOW_TEST_DB:-}" != "1" ]]; then
  printf 'FATAL: set ALLOW_TEST_DB=1 only for an explicitly disposable development/test database\n'; exit 1
fi

if [[ -z "${CONFIRM_DISPOSABLE_DB_HOST:-}" ]]; then
  printf 'FATAL: set CONFIRM_DISPOSABLE_DB_HOST to the exact disposable database hostname\n'; exit 1
fi

set -a
source "$BACKEND_DIR/.env" 2>/dev/null || true
set +a

if [[ -z "${DATABASE_URL:-}" ]]; then
  printf 'FATAL: DATABASE_URL is missing\n'; exit 1
fi

DB_HOST=$(node -e 'const u=new URL(process.env.DATABASE_URL); console.log(u.hostname)' 2>/dev/null)
DB_NAME=$(node -e 'const u=new URL(process.env.DATABASE_URL); console.log(u.pathname.slice(1))' 2>/dev/null)
if [[ "$DB_HOST" != "localhost" && "$DB_HOST" != "127.0.0.1" && "$DB_HOST" != "::1" ]] && [[ "$DB_NAME" != *test* && "$DB_NAME" != *dev* && "$DB_NAME" != *local* && "$DB_NAME" != *qa* ]]; then
  printf 'REMOTE_DISPOSABLE_DB: host=%s database=%s explicitly confirmed\n' "$DB_HOST" "$DB_NAME"
fi

if [[ "$CONFIRM_DISPOSABLE_DB_HOST" != "$DB_HOST" ]]; then
  printf 'FATAL: confirmed host does not match DATABASE_URL host (host=%s confirmed=%s)\n' "$DB_HOST" "$CONFIRM_DISPOSABLE_DB_HOST"; exit 1
fi

BASE_URL=${BASE_URL:-http://localhost:4000/api}
HTTP_CODE=$(curl -sS -o /dev/null -w '%{http_code}' "$BASE_URL/roles" 2>/dev/null || true)
if [[ "$HTTP_CODE" == "000" || -z "$HTTP_CODE" ]]; then
  printf 'FATAL: API is unreachable at %s\n' "$BASE_URL"; exit 1
fi

CLEANUP_STARTED=1

api_request 'A.1' 'Protected endpoint without token' GET "$BASE_URL/users/me"
check_status 'Missing token rejected' '401' "$LAST_STATUS"

api_request 'A.2' 'Administrator login' POST "$BASE_URL/auth/login" '' "$(jq -cn --arg e "$SEED_ADMIN_MAIL" --arg p "$SEED_ADMIN_PASSWORD" '{email:$e,password:$p}')"
check_status 'Admin login succeeds' '200' "$LAST_STATUS"
ADMIN_TOKEN=$(jq -r '.accessToken // empty' <<<"$LAST_BODY")
if [[ -z "$ADMIN_TOKEN" ]]; then printf 'FATAL: admin token missing\n'; exit 1; fi

api_request 'A.3' 'Invalid token rejected' GET "$BASE_URL/admin/roles" 'invalid-token'
check_status 'Invalid token rejected' '401' "$LAST_STATUS"

FOUNDER_PASSWORD='QA-Founders-2026!'
EMPLOYEE_PASSWORD='QA-Employees-2026!'
INVESTOR_PASSWORD='QA-Investors-2026!'
FOUNDER_IDS=(); EMPLOYEE_IDS=(); INVESTOR_IDS=();
FOUNDER_TOKENS=(); EMPLOYEE_TOKENS=(); INVESTOR_TOKENS=();

register_user() {
  local persona=$1 index=$2 email=$3 password=$4 name=$5
  local body
  body=$(jq -cn --arg n "$name" --arg e "$email" --arg p "$password" '{name:$n,email:$e,password:$p,roleSchemaId:null}')
  api_request "B.1" "Create verified QA $name" POST "$BASE_URL/admin/operations/members" "$ADMIN_TOKEN" "$body"
  check_status "Create verified QA $name" '201' "$LAST_STATUS"
  api_request "B.1" "Login QA $name" POST "$BASE_URL/auth/login" '' "$(jq -cn --arg e "$email" --arg p "$password" '{email:$e,password:$p}')"
  check_status "Login QA $name" '200' "$LAST_STATUS"
}

register_user 'founder' 1 'qa+founder-1@finder.local' "$FOUNDER_PASSWORD" 'QA Founder 1'
FOUNDER_TOKENS+=("$(jq -r '.accessToken // empty' <<<"$LAST_BODY")")
register_user 'founder' 2 'qa+founder-2@finder.local' "$FOUNDER_PASSWORD" 'QA Founder 2'
FOUNDER_TOKENS+=("$(jq -r '.accessToken // empty' <<<"$LAST_BODY")")
register_user 'employee' 1 'qa+employee-1@finder.local' "$EMPLOYEE_PASSWORD" 'QA Employee 1'
EMPLOYEE_TOKENS+=("$(jq -r '.accessToken // empty' <<<"$LAST_BODY")")
register_user 'employee' 2 'qa+employee-2@finder.local' "$EMPLOYEE_PASSWORD" 'QA Employee 2'
EMPLOYEE_TOKENS+=("$(jq -r '.accessToken // empty' <<<"$LAST_BODY")")
register_user 'investor' 1 'qa+investor-1@finder.local' "$INVESTOR_PASSWORD" 'QA Investor 1'
INVESTOR_TOKENS+=("$(jq -r '.accessToken // empty' <<<"$LAST_BODY")")
register_user 'employee' 3 'qa+employee-3@finder.local' "$EMPLOYEE_PASSWORD" 'QA Employee 3'
EMPLOYEE_TOKENS+=("$(jq -r '.accessToken // empty' <<<"$LAST_BODY")")
register_user 'investor' 2 'qa+investor-2@finder.local' "$INVESTOR_PASSWORD" 'QA Investor 2'
INVESTOR_TOKENS+=("$(jq -r '.accessToken // empty' <<<"$LAST_BODY")")
register_user 'investor' 3 'qa+investor-3@finder.local' "$INVESTOR_PASSWORD" 'QA Investor 3'
INVESTOR_TOKENS+=("$(jq -r '.accessToken // empty' <<<"$LAST_BODY")")

log 'C.1 Create QA roles'
ROLE_NAMES=('QA Founder' 'QA Employee' 'QA Investor')
ROLE_IDS=('' '' '')
for i in 0 1 2; do
  body=$(jq -cn --arg n "${ROLE_NAMES[$i]}" --arg d "QA scenario role $i" '{roleName:$n,description:$d,isActive:true,profileTemplate:{}}')
  api_request 'C.1' "Create ${ROLE_NAMES[$i]}" POST "$BASE_URL/admin/roles" "$ADMIN_TOKEN" "$body"
  check_status "Create ${ROLE_NAMES[$i]}" '201' "$LAST_STATUS"
  ROLE_IDS[$i]=$(jq -r '.id // empty' <<<"$LAST_BODY")
  if [[ -z "${ROLE_IDS[$i]}" ]]; then printf 'FATAL: missing role ID\n'; exit 1; fi
done

log 'C.1 List and fetch QA roles'
api_request 'C.1' 'List roles as admin' GET "$BASE_URL/admin/roles" "$ADMIN_TOKEN"
check_status 'Role list accessible' '200' "$LAST_STATUS"
api_request 'C.1' 'Fetch Founder role' GET "$BASE_URL/admin/roles/${ROLE_IDS[0]}" "$ADMIN_TOKEN"
check_status 'Founder role fetch' '200' "$LAST_STATUS"
api_request 'C.1' 'Update Founder role' PATCH "$BASE_URL/admin/roles/${ROLE_IDS[0]}" "$ADMIN_TOKEN" "$(jq -cn --arg d 'QA Founder updated description' '{description:$d}')"
check_status 'Founder role update' '200' "$LAST_STATUS"

log 'C.2 Duplicate and invalid role payload checks'
body=$(jq -cn --arg n 'QA Founder' '{roleName:$n,isActive:true}')
api_request 'C.2' 'Duplicate role name' POST "$BASE_URL/admin/roles" "$ADMIN_TOKEN" "$body"
check_status 'Duplicate role rejected' '4xx' "$LAST_STATUS"
api_request 'C.2' 'Invalid role payload' POST "$BASE_URL/admin/roles" "$ADMIN_TOKEN" '{"roleName":""}'
check_status 'Invalid role rejected' '4xx' "$LAST_STATUS"

log 'D.1 Create representative module contracts'
MODULE_IDS=()
create_module() {
  local name=$1 key=$2 input=$3 value=$4 strategy=$5 options=${6:-null}
  local body
  if [[ "$options" == 'null' ]]; then
    body=$(jq -cn --arg k "$key" --arg n "$name" --arg q "QA answer for $name" --arg i "$input" --arg v "$value" --arg s "$strategy" '{key:$k,name:$n,providerQuestion:$q,inputType:$i,valueType:$v,defaultMatchStrategy:$s,isActive:true}')
  else
    body=$(jq -cn --arg k "$key" --arg n "$name" --arg q "QA answer for $name" --arg i "$input" --arg v "$value" --arg s "$strategy" --argjson o "$options" '{key:$k,name:$n,providerQuestion:$q,inputType:$i,valueType:$v,options:$o,defaultMatchStrategy:$s,isActive:true}')
  fi
  api_request 'D.1' "Create module $key" POST "$BASE_URL/admin/modules" "$ADMIN_TOKEN" "$body"
  check_status "Create module $key" '201' "$LAST_STATUS"
  MODULE_IDS+=("$(jq -r '.id // empty' <<<"$LAST_BODY")")
}

create_module 'QA Industry' 'qa_industry' TEXT STRING EXACT_MATCH
create_module 'QA Bio' 'qa_bio' TEXTAREA STRING EXACT_MATCH
create_module 'QA Work Mode' 'qa_work_mode' SINGLE_SELECT STRING EXACT_MATCH '[{"value":"remote","label":"Remote"},{"value":"hybrid","label":"Hybrid"}]'
create_module 'QA Skills' 'qa_skills' MULTI_SELECT STRING_ARRAY SET_OVERLAP '[{"value":"react","label":"React"},{"value":"node","label":"Node"}]'
create_module 'QA Experience' 'qa_experience' NUMBER NUMBER NUMERIC_MIN
create_module 'QA Funding Range' 'qa_funding_range' RANGE NUMBER_RANGE RANGE_OVERLAP
create_module 'QA Relocation' 'qa_relocation' BOOLEAN BOOLEAN BOOLEAN_EQUAL

log 'D.1 Verify module catalogue'
api_request 'D.1' 'List active public modules' GET "$BASE_URL/modules" "${FOUNDER_TOKENS[0]:-$ADMIN_TOKEN}"
check_status 'Public module list' '200' "$LAST_STATUS"
api_request 'D.1' 'List modules as admin' GET "$BASE_URL/admin/modules" "$ADMIN_TOKEN"
check_status 'Admin module list' '200' "$LAST_STATUS"
api_request 'D.1' 'Fetch first QA module' GET "$BASE_URL/admin/modules/${MODULE_IDS[0]}" "$ADMIN_TOKEN"
check_status 'QA module detail' '200' "$LAST_STATUS"

log 'D.2 Invalid module contracts'
api_request 'D.2' 'Mismatch input and value' POST "$BASE_URL/admin/modules" "$ADMIN_TOKEN" '{"key":"qa_bad_contract","name":"Bad","providerQuestion":"Bad","inputType":"NUMBER","valueType":"STRING","defaultMatchStrategy":"EXACT_MATCH"}'
check_status 'Mismatch contract rejected' '4xx' "$LAST_STATUS"
api_request 'D.2' 'Duplicate module key' POST "$BASE_URL/admin/modules" "$ADMIN_TOKEN" "$(jq -cn --arg k 'qa_industry' '{key:$k,name:"Duplicate",providerQuestion:"Duplicate",inputType:"TEXT",valueType:"STRING",defaultMatchStrategy:"EXACT_MATCH"}')"
check_status 'Duplicate module key rejected' '4xx' "$LAST_STATUS"
api_request 'D.2' 'Select without options' POST "$BASE_URL/admin/modules" "$ADMIN_TOKEN" '{"key":"qa_bad_select","name":"Bad Select","providerQuestion":"Bad","inputType":"SINGLE_SELECT","valueType":"STRING","defaultMatchStrategy":"EXACT_MATCH"}'
check_status 'Select without options rejected' '4xx' "$LAST_STATUS"
api_request 'D.2' 'Duplicate option values' POST "$BASE_URL/admin/modules" "$ADMIN_TOKEN" '{"key":"qa_bad_options","name":"Bad Options","providerQuestion":"Bad","inputType":"MULTI_SELECT","valueType":"STRING_ARRAY","options":[{"value":"react","label":"React"},{"value":"react","label":"React 2"}],"defaultMatchStrategy":"SET_OVERLAP"}'
check_status 'Duplicate option values rejected' '4xx' "$LAST_STATUS"

log 'E.1 Configure role eligibility'
api_request 'E.1' 'Founder discovers Employee and Investor' PUT "$BASE_URL/admin/roles/${ROLE_IDS[0]}/assigned-roles" "$ADMIN_TOKEN" "$(jq -cn --arg e "${ROLE_IDS[1]}" --arg i "${ROLE_IDS[2]}" '{targetRoleIds:[$e,$i]}')"
check_status 'Founder assigned targets' '200' "$LAST_STATUS"
api_request 'E.1' 'Employee discovers Founder' PUT "$BASE_URL/admin/roles/${ROLE_IDS[1]}/assigned-roles" "$ADMIN_TOKEN" "$(jq -cn --arg f "${ROLE_IDS[0]}" '{targetRoleIds:[$f]}')"
check_status 'Employee assigned Founder' '200' "$LAST_STATUS"
api_request 'E.1' 'Investor discovers Founder' PUT "$BASE_URL/admin/roles/${ROLE_IDS[2]}/assigned-roles" "$ADMIN_TOKEN" "$(jq -cn --arg f "${ROLE_IDS[0]}" '{targetRoleIds:[$f]}')"
check_status 'Investor assigned Founder' '200' "$LAST_STATUS"

api_request 'E.1' 'Self-assignment rejected' PUT "$BASE_URL/admin/roles/${ROLE_IDS[0]}/assigned-roles" "$ADMIN_TOKEN" "$(jq -cn --arg r "${ROLE_IDS[0]}" '{targetRoleIds:[$r]}')"
check_status 'Self-assignment rejected' '4xx' "$LAST_STATUS"

log 'E.2 Create REQUIRE configurations'
REQUIRE_IDS=()
create_requirement() {
  local target=$1 module_id=$2 question=$3 strategy=$4 weight=$5
  local body
  body=$(jq -cn --arg t "$target" --arg m "$module_id" --arg q "$question" --arg s "$strategy" --argjson w "$weight" '{targetRoleId:$t,moduleId:$m,requirementQuestion:$q,matchStrategy:$s,weight:$w}')
  api_request 'E.2' "Require $module_id from $target" POST "$BASE_URL/admin/roles/${ROLE_IDS[0]}/requirements" "$ADMIN_TOKEN" "$body"
  check_status "Requirement ${module_id}" '201' "$LAST_STATUS"
  REQUIRE_IDS+=("$(jq -r '.id // empty' <<<"$LAST_BODY")")
}

create_requirement "${ROLE_IDS[1]}" "${MODULE_IDS[3]}" 'Which skills should the employee have?' 'SET_OVERLAP' 0.7
create_requirement "${ROLE_IDS[1]}" "${MODULE_IDS[4]}" 'Minimum employee experience?' 'NUMERIC_MIN' 0.3
create_requirement "${ROLE_IDS[2]}" "${MODULE_IDS[5]}" 'Which funding range is acceptable?' 'RANGE_OVERLAP' 1.0
create_requirement "${ROLE_IDS[1]}" "${MODULE_IDS[0]}" 'What industry should the employee have?' 'EXACT_MATCH' 1.0
create_requirement "${ROLE_IDS[1]}" "${MODULE_IDS[2]}" 'Which work mode should the employee have?' 'EXACT_MATCH' 1.0
create_requirement "${ROLE_IDS[1]}" "${MODULE_IDS[6]}" 'Must the employee be willing to relocate?' 'BOOLEAN_EQUAL' 1.0
create_requirement "${ROLE_IDS[1]}" "${MODULE_IDS[1]}" 'Informational founder bio requirement' 'NONE' 1.0

body=$(jq -cn --arg t "${ROLE_IDS[0]}" --arg m "${MODULE_IDS[0]}" '{targetRoleId:$t,moduleId:$m,requirementQuestion:"Which industry should the founder operate in?",matchStrategy:"EXACT_MATCH",weight:1.0}')
api_request 'E.2' 'Investor requires Founder industry' POST "$BASE_URL/admin/roles/${ROLE_IDS[2]}/requirements" "$ADMIN_TOKEN" "$body"
check_status 'Investor Founder-industry requirement' '201' "$LAST_STATUS"

log 'F.1 Onboard users'
for i in 0 1; do
  api_request 'F.1' "Founder $((i+1)) login" POST "$BASE_URL/auth/login" '' "$(jq -cn --arg e 'qa+founder-'$((i+1))'@finder.local' --arg p "$FOUNDER_PASSWORD" '{email:$e,password:$p}')"
  check_status "Founder $((i+1)) login" '200' "$LAST_STATUS"
  FOUNDER_TOKENS[$i]=$(jq -r '.accessToken // empty' <<<"$LAST_BODY")

  api_request 'F.1' "Get Founder $((i+1)) profile" GET "$BASE_URL/users/me" "${FOUNDER_TOKENS[$i]}"
  check_status "Founder $((i+1)) profile" '200' "$LAST_STATUS"
  FOUNDER_IDS[$i]=$(jq -r '.id // empty' <<<"$LAST_BODY")

  api_request 'F.1' "Assign Founder role $((i+1))" POST "$BASE_URL/users/me/role" "${FOUNDER_TOKENS[$i]}" "$(jq -cn --arg r "${ROLE_IDS[0]}" '{roleSchemaId:$r}')"
  check_status "Founder $((i+1)) role assignment" '200' "$LAST_STATUS"

done

for i in 0 1 2; do
  api_request 'F.1' "Employee $((i+1)) login" POST "$BASE_URL/auth/login" '' "$(jq -cn --arg e 'qa+employee-'$((i+1))'@finder.local' --arg p "$EMPLOYEE_PASSWORD" '{email:$e,password:$p}')"
  check_status "Employee $((i+1)) login" '200' "$LAST_STATUS"
  EMPLOYEE_TOKENS[$i]=$(jq -r '.accessToken // empty' <<<"$LAST_BODY")
  api_request 'F.1' "Assign Employee role $((i+1))" POST "$BASE_URL/users/me/role" "${EMPLOYEE_TOKENS[$i]}" "$(jq -cn --arg r "${ROLE_IDS[1]}" '{roleSchemaId:$r}')"
  check_status "Employee $((i+1)) role assignment" '200' "$LAST_STATUS"
  api_request 'F.1' "Get Employee $((i+1)) profile" GET "$BASE_URL/users/me" "${EMPLOYEE_TOKENS[$i]}"
  EMPLOYEE_IDS[$i]=$(jq -r '.id // empty' <<<"$LAST_BODY")
  check_status "Employee $((i+1)) profile" '200' "$LAST_STATUS"
 done

for i in 0 1 2; do
  api_request 'F.1' "Investor $((i+1)) login" POST "$BASE_URL/auth/login" '' "$(jq -cn --arg e 'qa+investor-'$((i+1))'@finder.local' --arg p "$INVESTOR_PASSWORD" '{email:$e,password:$p}')"
  check_status "Investor $((i+1)) login" '200' "$LAST_STATUS"
  INVESTOR_TOKENS[$i]=$(jq -r '.accessToken // empty' <<<"$LAST_BODY")
  api_request 'F.1' "Assign Investor role $((i+1))" POST "$BASE_URL/users/me/role" "${INVESTOR_TOKENS[$i]}" "$(jq -cn --arg r "${ROLE_IDS[2]}" '{roleSchemaId:$r}')"
  check_status "Investor $((i+1)) role assignment" '200' "$LAST_STATUS"
  api_request 'F.1' "Get Investor $((i+1)) profile" GET "$BASE_URL/users/me" "${INVESTOR_TOKENS[$i]}"
  INVESTOR_IDS[$i]=$(jq -r '.id // empty' <<<"$LAST_BODY")
  check_status "Investor $((i+1)) profile" '200' "$LAST_STATUS"
 done

api_request 'F.2' 'Onboarding schema' GET "$BASE_URL/roles/${ROLE_IDS[0]}/onboarding-schema" "${FOUNDER_TOKENS[0]}"
check_status 'Founder onboarding schema' '200' "$LAST_STATUS"
check_jq 'Onboarding schema contains role modules' "$LAST_BODY" '.roleModules | length > 0'

log 'G.1 Submit normalized answers'
FOUNDER_SCHEMA=$(curl -sS -H "Authorization: Bearer ${FOUNDER_TOKENS[0]}" "$BASE_URL/roles/${ROLE_IDS[0]}/onboarding-schema")
EMPLOYEE_SCHEMA=$(curl -sS -H "Authorization: Bearer ${EMPLOYEE_TOKENS[0]}" "$BASE_URL/roles/${ROLE_IDS[1]}/onboarding-schema")
INVESTOR_SCHEMA=$(curl -sS -H "Authorization: Bearer ${INVESTOR_TOKENS[0]}" "$BASE_URL/roles/${ROLE_IDS[2]}/onboarding-schema")

get_rm() { local schema=$1 key=$2 direction=$3; jq -r --arg k "$key" --arg d "$direction" '.roleModules[] | select(.module.key==$k and .direction==$d) | .id' <<<"$schema" | head -n1; }

FOUNDER_INDUSTRY_RM=$(get_rm "$FOUNDER_SCHEMA" qa_industry REQUIRE)
FOUNDER_WORK_RM=$(get_rm "$FOUNDER_SCHEMA" qa_work_mode REQUIRE)
FOUNDER_SKILL_RM=$(get_rm "$FOUNDER_SCHEMA" qa_skills REQUIRE)
FOUNDER_EXP_RM=$(get_rm "$FOUNDER_SCHEMA" qa_experience REQUIRE)
FOUNDER_BIO_RM=$(get_rm "$FOUNDER_SCHEMA" qa_bio REQUIRE)
FOUNDER_FUNDING_RM=$(get_rm "$FOUNDER_SCHEMA" qa_funding_range REQUIRE)
FOUNDER_RELOC_RM=$(get_rm "$FOUNDER_SCHEMA" qa_relocation REQUIRE)
FOUNDER_INDUSTRY_PROVIDE_RM=$(get_rm "$FOUNDER_SCHEMA" qa_industry PROVIDE)
FOUNDER_FUNDING_PROVIDE_RM=$(get_rm "$FOUNDER_SCHEMA" qa_funding_range PROVIDE)

EMPLOYEE_INDUSTRY_RM=$(get_rm "$EMPLOYEE_SCHEMA" qa_industry PROVIDE)
EMPLOYEE_WORK_RM=$(get_rm "$EMPLOYEE_SCHEMA" qa_work_mode PROVIDE)
EMPLOYEE_SKILL_RM=$(get_rm "$EMPLOYEE_SCHEMA" qa_skills PROVIDE)
EMPLOYEE_EXP_RM=$(get_rm "$EMPLOYEE_SCHEMA" qa_experience PROVIDE)
EMPLOYEE_BIO_RM=$(get_rm "$EMPLOYEE_SCHEMA" qa_bio PROVIDE)
EMPLOYEE_RELOC_RM=$(get_rm "$EMPLOYEE_SCHEMA" qa_relocation PROVIDE)

INVESTOR_INDUSTRY_RM=$(get_rm "$INVESTOR_SCHEMA" qa_industry REQUIRE)
INVESTOR_FUNDING_RM=$(get_rm "$INVESTOR_SCHEMA" qa_funding_range PROVIDE)

if [[ -n "$FOUNDER_SKILL_RM" && -n "$FOUNDER_EXP_RM" && -n "$EMPLOYEE_SKILL_RM" && -n "$EMPLOYEE_EXP_RM" ]]; then
  api_request 'G.1' 'Founder submit all strategy answers' PUT "$BASE_URL/users/me/module-answers" "${FOUNDER_TOKENS[0]}" "$(jq -cn --arg i "$FOUNDER_INDUSTRY_RM" --arg w "$FOUNDER_WORK_RM" --arg s "$FOUNDER_SKILL_RM" --arg e "$FOUNDER_EXP_RM" --arg b "$FOUNDER_BIO_RM" --arg f "$FOUNDER_FUNDING_RM" --arg r "$FOUNDER_RELOC_RM" --arg pi "$FOUNDER_INDUSTRY_PROVIDE_RM" '{answers:[{roleModuleId:$i,value:"saas"},{roleModuleId:$w,value:"remote"},{roleModuleId:$s,value:["react","node"]},{roleModuleId:$e,value:3},{roleModuleId:$b,value:"QA founder bio"},{roleModuleId:$f,value:{min:8,max:12}},{roleModuleId:$r,value:true},{roleModuleId:$pi,value:"saas"}]}')"
  check_status 'Founder answer batch accepted' '200' "$LAST_STATUS"

  api_request 'G.1' 'Employee 1 submit all provider answers' PUT "$BASE_URL/users/me/module-answers" "${EMPLOYEE_TOKENS[0]}" "$(jq -cn --arg i "$EMPLOYEE_INDUSTRY_RM" --arg w "$EMPLOYEE_WORK_RM" --arg s "$EMPLOYEE_SKILL_RM" --arg e "$EMPLOYEE_EXP_RM" --arg b "$EMPLOYEE_BIO_RM" --arg r "$EMPLOYEE_RELOC_RM" '{answers:[{roleModuleId:$i,value:"saas"},{roleModuleId:$w,value:"remote"},{roleModuleId:$s,value:["react","node"]},{roleModuleId:$e,value:5},{roleModuleId:$b,value:"Employee bio"},{roleModuleId:$r,value:true}]}')"
  check_status 'Employee 1 answer batch accepted' '200' "$LAST_STATUS"

  api_request 'G.1' 'Employee 2 submit known lower-score answers' PUT "$BASE_URL/users/me/module-answers" "${EMPLOYEE_TOKENS[1]}" "$(jq -cn --arg i "$EMPLOYEE_INDUSTRY_RM" --arg w "$EMPLOYEE_WORK_RM" --arg s "$EMPLOYEE_SKILL_RM" --arg e "$EMPLOYEE_EXP_RM" --arg b "$EMPLOYEE_BIO_RM" --arg r "$EMPLOYEE_RELOC_RM" '{answers:[{roleModuleId:$i,value:"fintech"},{roleModuleId:$w,value:"hybrid"},{roleModuleId:$s,value:["node"]},{roleModuleId:$e,value:2},{roleModuleId:$b,value:"Second employee"},{roleModuleId:$r,value:false}]}')"
  check_status 'Employee 2 known lower score accepted' '200' "$LAST_STATUS"

  api_request 'G.1' 'Employee 3 submit perfect-score answers' PUT "$BASE_URL/users/me/module-answers" "${EMPLOYEE_TOKENS[2]}" "$(jq -cn --arg i "$EMPLOYEE_INDUSTRY_RM" --arg w "$EMPLOYEE_WORK_RM" --arg s "$EMPLOYEE_SKILL_RM" --arg e "$EMPLOYEE_EXP_RM" --arg b "$EMPLOYEE_BIO_RM" --arg r "$EMPLOYEE_RELOC_RM" '{answers:[{roleModuleId:$i,value:"saas"},{roleModuleId:$w,value:"remote"},{roleModuleId:$s,value:["react","node"]},{roleModuleId:$e,value:5},{roleModuleId:$b,value:"Third employee"},{roleModuleId:$r,value:true}]}')"
  check_status 'Employee 3 perfect score accepted' '200' "$LAST_STATUS"

  api_request 'G.1' 'Investor 1 submit industry and funding answers' PUT "$BASE_URL/users/me/module-answers" "${INVESTOR_TOKENS[0]}" "$(jq -cn --arg i "$INVESTOR_INDUSTRY_RM" --arg f "$INVESTOR_FUNDING_RM" '{answers:[{roleModuleId:$i,value:"saas"},{roleModuleId:$f,value:{min:10,max:14}}]}')"
  check_status 'Investor 1 industry and funding answer accepted' '200' "$LAST_STATUS"
else
  skip_check 'Normalized answer round trip: expected role-module IDs missing'
fi

api_request 'G.2' 'Invalid answer JSON type' PUT "$BASE_URL/users/me/module-answers" "${FOUNDER_TOKENS[0]}" "$(jq -cn --arg r "$FOUNDER_EXP_RM" '{answers:[{roleModuleId:$r,value:"not-a-number"}]}')"
check_status 'Invalid answer type rejected' '4xx' "$LAST_STATUS"
api_request 'G.2' 'Invalid work-mode option' PUT "$BASE_URL/users/me/module-answers" "${FOUNDER_TOKENS[0]}" "$(jq -cn --arg r "$FOUNDER_WORK_RM" '{answers:[{roleModuleId:$r,value:"onsite"}]}')"
check_status 'Invalid select answer rejected' '4xx' "$LAST_STATUS"
api_request 'G.2' 'Invalid range answer' PUT "$BASE_URL/users/me/module-answers" "${FOUNDER_TOKENS[0]}" "$(jq -cn --arg r "$FOUNDER_FUNDING_RM" '{answers:[{roleModuleId:$r,value:{min:12,max:8}}]}')"
check_status 'Reversed range rejected' '4xx' "$LAST_STATUS"
api_request 'G.2' 'Foreign role-module answer' PUT "$BASE_URL/users/me/module-answers" "${FOUNDER_TOKENS[0]}" "$(jq -cn --arg r "$EMPLOYEE_SKILL_RM" '{answers:[{roleModuleId:$r,value:["react"]}]}')"
check_status 'Foreign role-module rejected' '4xx' "$LAST_STATUS"
api_request 'G.2' 'Empty answer batch' PUT "$BASE_URL/users/me/module-answers" "${FOUNDER_TOKENS[0]}" '{"answers":[]}'
check_status 'Empty answer batch rejected' '4xx' "$LAST_STATUS"
api_request 'G.2' 'Duplicate entries in answer batch' PUT "$BASE_URL/users/me/module-answers" "${FOUNDER_TOKENS[0]}" "$(jq -cn --arg r "$FOUNDER_EXP_RM" '{answers:[{roleModuleId:$r,value:3},{roleModuleId:$r,value:4}]}')"
check_status 'Duplicate answer entries rejected' '4xx' "$LAST_STATUS"

api_request 'G.2' 'Assign unknown role' POST "$BASE_URL/users/me/role" "${FOUNDER_TOKENS[1]}" '{"roleSchemaId":"qa_unknown_role"}'
check_status 'Unknown role assignment rejected' '404' "$LAST_STATUS"

api_request 'J.1' 'Refresh with invalid token body' POST "$BASE_URL/auth/refresh" '' '{"refreshToken":"invalid-refresh-token"}'
check_status 'Invalid refresh token rejected' '4xx' "$LAST_STATUS"
api_request 'J.1' 'Administrator login before refresh cookie' POST "$BASE_URL/auth/login" '' "$(jq -cn --arg e "$SEED_ADMIN_MAIL" --arg p "$SEED_ADMIN_PASSWORD" '{email:$e,password:$p}')"
check_status 'Admin login for refresh cookie' '200' "$LAST_STATUS"
api_request 'J.1' 'Refresh with valid cookie' POST "$BASE_URL/auth/refresh" '' ''
check_status 'Valid refresh token succeeds' '200' "$LAST_STATUS"

log 'Scenario complete'
api_request 'G.4' 'Update Employee profile photo' POST "$BASE_URL/users/me/profile-photo" "${EMPLOYEE_TOKENS[0]}" '{"profilePhotoUrl":"https://example.test/qa-employee.png"}'
check_status 'Profile photo update' '200' "$LAST_STATUS"
api_request 'G.4' 'Delete Employee profile photo' DELETE "$BASE_URL/users/me/profile-photo" "${EMPLOYEE_TOKENS[0]}"
check_status 'Profile photo delete' '200' "$LAST_STATUS"

log 'H.1 Pagination and PASS coverage'
CURSOR=''
PAGE_NUM=1
SEEN_IDS='[]'
while true; do
  if [[ -n "$CURSOR" ]]; then
    api_request 'H.1' "Founder feed page $PAGE_NUM" GET "$BASE_URL/feed?limit=2&cursor=$CURSOR" "${FOUNDER_TOKENS[0]}"
  else
    api_request 'H.1' "Founder feed page $PAGE_NUM" GET "$BASE_URL/feed?limit=2" "${FOUNDER_TOKENS[0]}"
  fi
  check_status "Founder feed page $PAGE_NUM" '200' "$LAST_STATUS"
  if [[ "$PAGE_NUM" -eq 2 ]]; then
    check_jq 'Lower Employee 2 known score is below 1' "$LAST_BODY" --arg id "${EMPLOYEE_IDS[1]}" '[.items[] | select(.candidate.id==$id) | .score][0] != null and ([.items[] | select(.candidate.id==$id) | .score][0] < 1)'
  fi
  IDS=$(jq -r '[.items[].candidate.id] | join("\n")' <<<"$LAST_BODY")
  while IFS= read -r candidate_id; do
    [[ -n "$candidate_id" ]] || continue
    if jq -e --arg id "$candidate_id" 'index($id) != null' >/dev/null 2>&1 <<<"$SEEN_IDS"; then
      check_status "No duplicate candidate $candidate_id" 'never' 'duplicate'
    else
      SEEN_IDS=$(jq -c --arg id "$candidate_id" '. + [$id]' <<<"$SEEN_IDS")
    fi
  done <<<"$IDS"
  NEXT=$(jq -r '.nextCursor // empty' <<<"$LAST_BODY")
  [[ -n "$NEXT" ]] || break
  CURSOR=$NEXT
  PAGE_NUM=$((PAGE_NUM + 1))
  [[ "$PAGE_NUM" -le 5 ]] || break
done
check_jq 'Pagination produced at least two pages' "$(jq -cn --argjson count "$PAGE_NUM" '{count:$count}')" '.count >= 2'

api_request 'H.1' 'PASS Employee 2' POST "$BASE_URL/interactions/pass/${EMPLOYEE_IDS[1]}" "${FOUNDER_TOKENS[0]}"
check_status 'PASS Employee 2 accepted' '200' "$LAST_STATUS"
api_request 'H.1' 'Founder feed after PASS' GET "$BASE_URL/feed?limit=20" "${FOUNDER_TOKENS[0]}"
check_status 'Founder feed after PASS' '200' "$LAST_STATUS"
check_jq 'Passed Employee 2 excluded' "$LAST_BODY" --arg id "${EMPLOYEE_IDS[1]}" '[.items[].candidate.id] | index($id) == null'

api_request 'H.1' 'Founder-Investor matched feed' GET "$BASE_URL/feed?limit=20" "${FOUNDER_TOKENS[0]}"
check_status 'Founder-Investor feed accessible' '200' "$LAST_STATUS"
api_request 'H.1' 'Investor feed' GET "$BASE_URL/feed?limit=20" "${INVESTOR_TOKENS[0]}"
check_status 'Investor feed accessible' '200' "$LAST_STATUS"
check_jq 'Investor feed contains Founder' "$LAST_BODY" --arg id "${FOUNDER_IDS[0]}" '[.items[].candidate.id] | index($id) != null'

api_request 'H.1' 'Founder feed for known score assertions' GET "$BASE_URL/feed?limit=20" "${FOUNDER_TOKENS[0]}"
check_status 'Founder known-score feed accessible' '200' "$LAST_STATUS"
check_jq 'EXACT, SET_OVERLAP, NUMERIC_MIN and BOOLEAN_EQUAL known result is 1' "$LAST_BODY" --arg id "${EMPLOYEE_IDS[0]}" '[.items[] | select(.candidate.id==$id) | .score][0] == 1'
check_jq 'NONE strategy contributes no score' "$LAST_BODY" --arg id "${EMPLOYEE_IDS[0]}" '[.items[] | select(.candidate.id==$id) | .score][0] == 1'
check_jq 'RANGE_OVERLAP Investor score is 0.5' "$LAST_BODY" --arg id "${INVESTOR_IDS[0]}" '[.items[] | select(.candidate.id==$id) | .score][0] == 0.5'

api_request 'H.1' 'Investor reciprocal feed for exact match' GET "$BASE_URL/feed?limit=20" "${INVESTOR_TOKENS[0]}"
check_status 'Investor reciprocal feed accessible' '200' "$LAST_STATUS"
check_jq 'Investor reciprocal EXACT_MATCH score is 1' "$LAST_BODY" --arg id "${FOUNDER_IDS[0]}" '[.items[] | select(.candidate.id==$id) | .score][0] == 1'

log 'K.1 Answer and configuration deletion'
api_request 'K.1' 'Delete Founder skill answer' DELETE "$BASE_URL/users/me/module-answers/$FOUNDER_SKILL_RM" "${FOUNDER_TOKENS[0]}"
check_status 'Founder skill answer deleted' '200' "$LAST_STATUS"
api_request 'K.1' 'Delete REQUIRE after answer removal' DELETE "$BASE_URL/admin/roles/role-modules/$FOUNDER_SKILL_RM" "$ADMIN_TOKEN"
check_status 'Founder REQUIRE deletion accepted' '200' "$LAST_STATUS"
api_request 'K.1' 'Delete PROVIDE role module safely rejected' DELETE "$BASE_URL/admin/roles/role-modules/$EMPLOYEE_SKILL_RM" "$ADMIN_TOKEN"
check_status 'Shared PROVIDE role module deletion rejected or preserved' '4xx' "$LAST_STATUS"

api_request 'K.2' 'Create module for deactivation' POST "$BASE_URL/admin/modules" "$ADMIN_TOKEN" '{"key":"qa_deactivate","name":"QA Deactivate","providerQuestion":"QA deactivation module","inputType":"TEXT","valueType":"STRING","defaultMatchStrategy":"EXACT_MATCH","isActive":true}'
check_status 'Deactivation module created' '201' "$LAST_STATUS"
DEACTIVATE_MODULE_ID=$(jq -r '.id // empty' <<<"$LAST_BODY")
if [[ -n "$DEACTIVATE_MODULE_ID" ]]; then
  body=$(jq -cn --arg t "${ROLE_IDS[1]}" --arg m "$DEACTIVATE_MODULE_ID" '{targetRoleId:$t,moduleId:$m,requirementQuestion:"QA deactivation requirement",matchStrategy:"EXACT_MATCH",weight:1}')
  api_request 'K.2' 'Attach deactivation module to role' POST "$BASE_URL/admin/roles/${ROLE_IDS[0]}/requirements" "$ADMIN_TOKEN" "$body"
  check_status 'Deactivation module attached' '201' "$LAST_STATUS"
  api_request 'K.2' 'Deactivate used module' DELETE "$BASE_URL/admin/modules/$DEACTIVATE_MODULE_ID" "$ADMIN_TOKEN"
  check_status 'Used module deactivated rather than deleted' '200' "$LAST_STATUS"
  check_jq 'Deactivated module is inactive' "$LAST_BODY" '.isActive == false'
else
  skip_check 'Module deactivation: module ID missing'
fi

log 'K.3 Cleanup verification follows through cleanup.sql'
