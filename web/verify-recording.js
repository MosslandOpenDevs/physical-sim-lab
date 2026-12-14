import assert from "node:assert/strict";
import {readFile,stat} from "node:fs/promises";

export function comparison(actual,expected,stats,key="bundle"){
  if(typeof expected==="number"){
    if(!Number.isFinite(actual))throw new Error("Invalid measurement in "+key);
    const delta=Math.abs(expected-actual);
    if(delta>1e-5)throw new Error("Measurement mismatch in "+key+" by "+delta);
    stats.maxAbs=Math.max(stats.maxAbs,delta);
    stats.numbers++;
  }else if(Array.isArray(expected)){
    assert.ok(Array.isArray(actual)&&actual.length===expected.length,"Wrong length in "+key);
    for(let j=0;j<expected.length;j++)comparison(actual[j],expected[j],stats,key+"["+j+"]");
  }else if(expected&&typeof expected==="object"){
    assert.ok(actual&&typeof actual==="object"&&!Array.isArray(actual),"Missing "+key);
    assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),"Fields in "+key);
    for(const field of Object.keys(expected))comparison(actual[field],expected[field],stats,key+"."+field);
  }else if(actual!==expected)throw new Error("Value mismatch in "+key);
}

export async function read(path){
  const info=await stat(path);
  assert.ok(info.isFile()&&info.size<=16*1024*1024,"Choose a regular file up to 16 MiB");
  return readFile(path);
}
