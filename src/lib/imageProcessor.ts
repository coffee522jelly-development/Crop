import * as ort from "onnxruntime-web";
import Jimp from "jimp";

ort.env.wasm.wasmPaths = "/";

export async function removeBackgroundAI(imageBuffer: ArrayBuffer, onnxModelUrl: string): Promise<string> {
    const session = await ort.InferenceSession.create(onnxModelUrl);

    // Provide the buffer using native Uint8Array without needing Node's Buffer
    const image = await Jimp.read(imageBuffer as any); // Jimp handles ArrayBuffer natively
    const originalWidth = image.bitmap.width;
    const originalHeight = image.bitmap.height;

    // U2Net expects 320x320
    const targetSize = 320;
    const resizedImage = image.clone().resize(targetSize, targetSize);

    const tensorData = new Float32Array(3 * targetSize * targetSize);
    for (let y = 0; y < targetSize; y++) {
        for (let x = 0; x < targetSize; x++) {
            const pixel = Jimp.intToRGBA(resizedImage.getPixelColor(x, y));
            const r = (pixel.r / 255.0 - 0.485) / 0.229;
            const g = (pixel.g / 255.0 - 0.456) / 0.224;
            const b = (pixel.b / 255.0 - 0.406) / 0.225;

            tensorData[y * targetSize + x] = r;
            tensorData[targetSize * targetSize + y * targetSize + x] = g;
            tensorData[2 * targetSize * targetSize + y * targetSize + x] = b;
        }
    }

    const inputTensor = new ort.Tensor("float32", tensorData, [1, 3, targetSize, targetSize]);
    const feeds: Record<string, ort.Tensor> = {};
    feeds[session.inputNames[0]] = inputTensor;

    const results = await session.run(feeds);
    const outputName = session.outputNames[0]; // U2Net usually outputs d1, d2... d1 is the main mask
    const outputMask = results[outputName].data as Float32Array;

    const maskImage = await Jimp.create(targetSize, targetSize, 0xffffffff);
    for (let y = 0; y < targetSize; y++) {
        for (let x = 0; x < targetSize; x++) {
            // output is not probability but raw logit, apply sigmoid
            const logit = outputMask[y * targetSize + x];
            const prob = 1.0 / (1.0 + Math.exp(-logit));
            const alpha = Math.round(prob * 255);
            maskImage.setPixelColor(Jimp.rgbaToInt(255, 255, 255, alpha), x, y);
        }
    }

    // Resize mask back to original size
    maskImage.resize(originalWidth, originalHeight);

    // Apply mask to original image
    for (let y = 0; y < originalHeight; y++) {
        for (let x = 0; x < originalWidth; x++) {
            const maskPixel = Jimp.intToRGBA(maskImage.getPixelColor(x, y));
            const imgPixel = Jimp.intToRGBA(image.getPixelColor(x, y));
            image.setPixelColor(Jimp.rgbaToInt(imgPixel.r, imgPixel.g, imgPixel.b, maskPixel.a), x, y);
        }
    }

    const resultBuffer = await image.getBase64Async(Jimp.MIME_PNG);
    return resultBuffer;
}

export async function removeBackgroundColor(
    imageBuffer: ArrayBuffer,
    hexColor: string,
    tolerance: number
): Promise<string> {
    const image = await Jimp.read(imageBuffer as any);

    // Parse hex to RGB
    const targetHex = hexColor.replace("#", "");
    const rT = parseInt(targetHex.substring(0, 2), 16);
    const gT = parseInt(targetHex.substring(2, 4), 16);
    const bT = parseInt(targetHex.substring(4, 6), 16);

    image.scan(0, 0, image.bitmap.width, image.bitmap.height, function(x: number, y: number, idx: number) {
        const r = this.bitmap.data[idx + 0];
        const g = this.bitmap.data[idx + 1];
        const b = this.bitmap.data[idx + 2];
        const a = this.bitmap.data[idx + 3];

        // Calculate distance
        const distance = Math.sqrt(Math.pow(r - rT, 2) + Math.pow(g - gT, 2) + Math.pow(b - bT, 2));

        if (distance <= tolerance) {
            this.bitmap.data[idx + 3] = 0; // Set transparent
        }
    });

    const resultBuffer = await image.getBase64Async(Jimp.MIME_PNG);
    return resultBuffer;
}
