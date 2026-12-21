(function(){
function imagePreview(file) {
    return new Promise(async function (resolve) {
      var bitmap, image, url;
      try {
        if (/\.(psd|psb)$/i.test(file.name)) {
          var header = new DataView(await file.slice(0, 26).arrayBuffer());
          if (header.byteLength >= 26 && header.getUint32(0, false) === 0x38425053 &&
              (header.getUint16(4, false) === 1 || header.getUint16(4, false) === 2)) {
            resolve({width: header.getUint32(18, false), height: header.getUint32(14, false)});
          } else resolve({});
          return;
        }
        if (!/\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name)) { resolve({}); return; }
        var width, height, canvas = document.createElement('canvas');
        if (/\.svg$/i.test(file.name)) {
          url = URL.createObjectURL(file);
          image = new Image();
          await new Promise(function (done, fail) { image.onload = done; image.onerror = fail; image.src = url; });
          width = image.naturalWidth; height = image.naturalHeight;
        } else {
          bitmap = await createImageBitmap(file);
          width = bitmap.width; height = bitmap.height;
        }
        if (!width || !height) throw new Error('Brak wymiarów obrazu');
        var scale = Math.min(1, 480 / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        canvas.getContext('2d').drawImage(bitmap || image, 0, 0, canvas.width, canvas.height);
        resolve({width: width, height: height, preview: canvas.toDataURL('image/webp', 0.78)});
      } catch (_) { resolve({}); }
      finally { if (bitmap) bitmap.close(); if (url) URL.revokeObjectURL(url); }
    });
  }
window.ktxAssetsThumbnails={imagePreview:imagePreview};
})();
