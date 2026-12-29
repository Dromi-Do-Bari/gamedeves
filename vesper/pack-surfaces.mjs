// Run with Node and ImageMagick 6. Inputs are the CC0 maps listed in MATERIALS.md.
// Keep the two small atlases in the APK. No network or packing on the device.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const names=['asphalt_02','concrete_panels','exterior_wall_cladding_02','metal_plate_02'];
function convert(input,...args){
    return execFileSync('convert',['-',...args],{input,maxBuffer:16<<20});
}
const albedo=[],detail=[];
for(const name of names){
    const original=readFileSync('archive-textures/'+name+'.js','utf8');
    const [diffuse,normal,rough]=[...original.matchAll(/jpeg;base64,([A-Za-z0-9+/=]+)/g)]
        .map(([,jpg])=>convert(Buffer.from(jpg,'base64'),'-resize','256x256!','-strip','png:-'));
    // Keep normal X and Y independent. Avoid chroma subsampling of data channels.
    const r=convert(normal,'-channel','R','-separate','pgm:-');
    const g=convert(normal,'-channel','G','-separate','pgm:-');
    const b=convert(rough,'-colorspace','Gray','pgm:-');
    detail.push(convert(Buffer.concat([r,g,b]),'-set','colorspace','sRGB','-combine','ppm:-'));
    albedo.push(convert(diffuse,'ppm:-'));
}
function atlas(images,...options){
    return convert(Buffer.concat(images),'-crop','256x256+0+0','+repage','-append',
        '-crop','256x512','+repage','+append','-strip',...options,'webp:-').toString('base64');
}
// Two vertical columns, flipped vertically by TextureLoader.
const data=[atlas(albedo,'-quality','87'),atlas(detail,'-define','webp:lossless=true')];
writeFileSync('src/main/assets/art/surface.js','loadRelief('+data.map(s=>'"data:image/webp;base64,'+s+'"').join(',')+');\n');
