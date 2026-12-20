export function profileAssetRange(range:string,length:number):{start:number;end:number}|null {
  const match=/^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if(!match || length<1 || (!match[1]&&!match[2]))return null;
  if(!match[1]){
    const suffix=Number(match[2]);
    if(!Number.isSafeInteger(suffix)||suffix<1)return null;
    return {start:Math.max(0,length-suffix),end:length-1};
  }
  const start=Number(match[1]);
  const requestedEnd=match[2]?Number(match[2]):length-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(requestedEnd)||start>=length||requestedEnd<start)return null;
  return {start,end:Math.min(requestedEnd,length-1)};
}
