import test from "node:test";
import assert from "node:assert/strict";
import {access,readFile} from "node:fs/promises";
import {experiments} from "./public/explore/experiments.js";

test("Catalog routes cover the public demo table and have local assets",async()=>{
  const root=new URL("./public/explore/",import.meta.url);
  const site="https://mosslandopendevs.github.io/physical-sim-lab/";
  const readme=String(await readFile(new URL("../README.md",import.meta.url)));
  const table=readme.split("## Run the 3D demos")[1].split("| Browser demo |")[1].split("In the MuJoCo Live demos")[0];
  const links=[...table.matchAll(/^\| \[.*?\]\((https:\/\/[^)]+)\)/gm)].map(match=>match[1]);
  const routes=new Set();
  for(const item of experiments){
    if(item.art){
      await access(new URL(item.art,root));
      await access(new URL(item.url.split(/[?#]/)[0]+"index.html",root));
    }else{
      const filename=item.url.split("/main/")[1];
      await access(new URL("../"+filename,import.meta.url));
    }
    routes.add(new URL(item.url,site+"explore/").href);
  }
  assert.equal(routes.size,experiments.length);
  assert.deepEqual(routes,new Set(links));
  assert.equal(experiments.filter(x=>x.challenge).length,4);
});
