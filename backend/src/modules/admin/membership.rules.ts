export function grantIsActive(grant:{endedAt:Date|null;expiresAt:Date|null}|undefined|null,now:Date) {
  return Boolean(grant&&!grant.endedAt&&(!grant.expiresAt||grant.expiresAt>now));
}

export function exceedsDailyLimit(limit:number,used:number) {
  return limit!==-1&&used>=limit;
}

export function utcDayStart(now:Date) {
  const start=new Date(now);
  start.setUTCHours(0,0,0,0);
  return start;
}

export function effectiveMatchLimit(plan:{pricePaise:number;matchLimit:number}) {
  return plan.pricePaise>0?-1:plan.matchLimit;
}

export function alreadyOnPlan(grant:{planId:string;endedAt:Date|null;expiresAt:Date|null}|undefined|null,planId:string,now:Date) {
  return grant?.planId===planId&&grantIsActive(grant,now);
}

export function planExpiry(planId:string,interval:string,startsAt:Date) {
  if(planId==="free"||interval==="once")return null;
  const expiresAt=new Date(startsAt);
  const day=expiresAt.getUTCDate();
  expiresAt.setUTCDate(1);
  if(interval==="month")expiresAt.setUTCMonth(expiresAt.getUTCMonth()+1);
  else if(interval==="year")expiresAt.setUTCFullYear(expiresAt.getUTCFullYear()+1);
  else throw new Error("Plan billing interval is not supported.");
  const lastDay=new Date(Date.UTC(expiresAt.getUTCFullYear(),expiresAt.getUTCMonth()+1,0)).getUTCDate();
  expiresAt.setUTCDate(Math.min(day,lastDay));
  return expiresAt;
}
