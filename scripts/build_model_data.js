#!/usr/bin/env node
// Extract a light 3-D support-point model from the actual MJCF/STL files.
// The browser projects these points to a 2-D side view after FK.
const fs = require('fs');
const path = require('path');

const defaultXml = 'C:\\Users\\tingx\\.feagi\\my_experiments\\xarm6_no_bun\\model\\xarm6_gripper.xml';
const xmlPath = path.resolve(process.argv[2] || defaultXml);
const outPath = path.resolve(__dirname, '..', 'data', 'model_data.js');
const xml = fs.readFileSync(xmlPath, 'utf8').replace(/<!--[\s\S]*?-->/g, '');

function attrs(tag) {
  const out = {};
  for (const match of tag.matchAll(/([\w:-]+)="([^"]*)"/g)) out[match[1]] = match[2];
  return out;
}
function nums(value, fallback) {
  return (value || fallback).trim().split(/\s+/).map(Number);
}

const meshFiles = {};
for (const match of xml.matchAll(/<mesh\b[^>]*\/>/g)) {
  const a = attrs(match[0]);
  if (a.name && a.file && /\.stl$/i.test(a.file)) meshFiles[a.name] = a.file;
}

const root = {name: 'world', pos: [0, 0, 0], quat: [1, 0, 0, 0], meshes: [], children: []};
const stack = [root];
for (const match of xml.matchAll(/<\/body\s*>|<body\b[^>]*>|<joint\b[^>]*\/>|<geom\b[^>]*\/>|<site\b[^>]*\/>/g)) {
  const tag = match[0];
  if (tag.startsWith('</body')) { stack.pop(); continue; }
  const a = attrs(tag);
  const node = stack[stack.length - 1];
  if (tag.startsWith('<body')) {
    const child = {name: a.name || '', pos: nums(a.pos, '0 0 0'),
      quat: nums(a.quat, '1 0 0 0'), meshes: [], children: []};
    node.children.push(child);
    stack.push(child);
  } else if (tag.startsWith('<joint') && a.name) {
    node.joint = {name: a.name, axis: nums(a.axis, '0 0 1'),
      pos: nums(a.pos, '0 0 0'), range: a.range ? nums(a.range, '') : null};
  } else if (tag.startsWith('<geom') && meshFiles[a.mesh]) {
    node.meshes.push({name: a.mesh, pos: nums(a.pos, '0 0 0'),
      quat: nums(a.quat, '1 0 0 0')});
  } else if (tag.startsWith('<site') && ['flange', 'link_tcp'].includes(a.name)) {
    node.sites ??= [];
    node.sites.push({name: a.name, pos: nums(a.pos, '0 0 0')});
  }
}

function stlVertices(file) {
  const buffer = fs.readFileSync(file);
  const count = buffer.length >= 84 ? buffer.readUInt32LE(80) : 0;
  const vertices = [];
  if (count > 0 && 84 + count * 50 === buffer.length) {
    for (let i = 0; i < count; i++) {
      const offset = 84 + i * 50 + 12;
      for (let k = 0; k < 3; k++) {
        const p = [0, 1, 2].map(j => buffer.readFloatLE(offset + k * 12 + j * 4));
        vertices.push(p);
      }
    }
  } else {
    const text = buffer.toString('utf8');
    for (const match of text.matchAll(/\bvertex\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/g))
      vertices.push([Number(match[1]), Number(match[2]), Number(match[3])]);
  }
  if (!vertices.length) throw new Error(`No STL vertices in ${file}`);
  return vertices;
}

const directions = [];
for (let i = 0; i < 256; i++) {
  const z = 1 - 2 * (i + 0.5) / 256;
  const a = i * Math.PI * (3 - Math.sqrt(5));
  const r = Math.sqrt(1 - z * z);
  directions.push([r * Math.cos(a), r * Math.sin(a), z]);
}
for (let i = 0; i < 180; i++) {
  const a = i * 2 * Math.PI / 180;
  directions.push([Math.cos(a), 0, Math.sin(a)]);
}
directions.push([0, 1, 0], [0, -1, 0]);

const clouds = {};
for (const [name, relative] of Object.entries(meshFiles)) {
  const file = path.join(path.dirname(xmlPath), 'assets', relative);
  const vertices = stlVertices(file);
  const chosen = new Map();
  for (const d of directions) {
    let best = -Infinity, point;
    for (const p of vertices) {
      const dot = p[0] * d[0] + p[1] * d[1] + p[2] * d[2];
      if (dot > best) { best = dot; point = p; }
    }
    const rounded = point.map(v => Math.round(v * 10000) / 10000);
    chosen.set(rounded.join(','), rounded);
  }
  clouds[name] = [...chosen.values()];
  console.log(`${name}: ${vertices.length} STL vertices -> ${clouds[name].length} support points`);
}

const data = {source: xmlPath, generated: new Date().toISOString(), nodes: root.children,
  clouds, levelCount: 20};
fs.writeFileSync(outPath, "(function(root,data){if(typeof module===\"object\"&&module.exports)module.exports=data;else root.MODEL_DATA=data;})(globalThis," + JSON.stringify(data) + ');\n', 'utf8');
console.log(`Wrote ${outPath} (${Math.round(fs.statSync(outPath).size / 1024)} KiB)`);
