import sharp from 'sharp';
const [src, dst, top, h] = process.argv.slice(2);
const m = await sharp(src).metadata();
const height = Math.min(Number(h), m.height - Number(top));
await sharp(src).extract({ left: 0, top: Number(top), width: m.width, height }).toFile(dst);
