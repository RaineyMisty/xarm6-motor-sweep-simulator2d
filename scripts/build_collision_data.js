const fs=require('fs');
const path=require('path');

const defaultXml='C:\\Users\\tingx\\.feagi\\my_experiments\\xarm6_no_bun\\model\\xarm6_gripper.xml';
const xmlPath=path.resolve(process.argv[2]||defaultXml);
const xml=fs.readFileSync(xmlPath,'utf8');
const hulls={};
for(const match of xml.matchAll(/<mesh\b[^>]*\/>/g)) {
  const tag=match[0];
  const name=tag.match(/\bname="([^"]+)"/)?.[1];
  const relative=tag.match(/\bfile="([^"]+)"/)?.[1];
  if(!name?.endsWith('_vhacd') || !relative?.endsWith('.obj')) continue;
  const key=name.slice(0,-'_vhacd'.length);
  const lines=fs.readFileSync(path.join(path.dirname(xmlPath),'assets',relative),'utf8').split(/\r?\n/);
  const pieces=[];
  let vertices=null;
  for(const line of lines) {
    if(line.startsWith('o ')) {
      if(vertices?.length) pieces.push(vertices);
      vertices=[];
    } else if(line.startsWith('v ') && vertices) {
      vertices.push(line.trim().split(/\s+/).slice(1,4).map(Number));
    }
  }
  if(vertices?.length) pieces.push(vertices);
  if(!pieces.length) throw new Error(`No convex pieces in ${relative}`);
  hulls[key]=pieces;
}
for(const name of ['base','link1','link2','link3','link4','link5','link6'])
  if(!hulls[name]) throw new Error(`Missing collision mesh for ${name}`);
const output=path.join(__dirname,'..','data','collision_data.js');
const data={source:xmlPath,hulls};
fs.writeFileSync(output,
  '(function(root,data){if(typeof module==="object"&&module.exports)module.exports=data;else root.COLLISION_DATA=data;})(globalThis,'+
  JSON.stringify(data)+');\n');
console.log(`Wrote ${output}`);
