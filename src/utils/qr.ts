import QRCode from 'qrcode';

const FINDER_SIZE = 7;

function isInsideFinder(row: number, col: number, count: number): boolean {
  const inTopLeft = row < FINDER_SIZE && col < FINDER_SIZE;
  const inTopRight = row < FINDER_SIZE && col >= count - FINDER_SIZE;
  const inBottomLeft = row >= count - FINDER_SIZE && col < FINDER_SIZE;
  return inTopLeft || inTopRight || inBottomLeft;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawFinderPattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  moduleSize: number
): void {
  const outerSize = FINDER_SIZE * moduleSize;
  const outerRadius = moduleSize * 0.72;
  const innerInset = moduleSize;
  const innerSize = (FINDER_SIZE - 2) * moduleSize;
  const innerRadius = moduleSize * 0.38;

  // Rounded outer square frame
  traceRoundedRect(ctx, x, y, outerSize, outerSize, outerRadius);
  ctx.fillStyle = '#000000';
  ctx.fill();

  // White inner cutout
  traceRoundedRect(ctx, x + innerInset, y + innerInset, innerSize, innerSize, innerRadius);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Solid circular inner eye
  ctx.beginPath();
  ctx.arc(x + outerSize / 2, y + outerSize / 2, moduleSize * 1.5, 0, Math.PI * 2);
  ctx.fillStyle = '#000000';
  ctx.fill();
}

function drawScanMenuBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  badgeSize: number,
  moduleSize: number
): void {
  const radius = badgeSize * 0.28;
  const borderWidth = Math.max(moduleSize * 0.52, badgeSize * 0.048);
  const haloPad = Math.max(moduleSize * 0.35, borderWidth * 0.45);

  const haloSize = badgeSize + haloPad * 2;
  const haloX = cx - haloSize / 2;
  const haloY = cy - haloSize / 2;

  // White halo behind badge so adjacent dots never clash with the border
  traceRoundedRect(ctx, haloX, haloY, haloSize, haloSize, radius + haloPad * 0.8);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  const x = cx - badgeSize / 2;
  const y = cy - badgeSize / 2;

  // Black rounded-square frame
  traceRoundedRect(
    ctx,
    x - borderWidth / 2,
    y - borderWidth / 2,
    badgeSize + borderWidth,
    badgeSize + borderWidth,
    radius + borderWidth * 0.45
  );
  ctx.fillStyle = '#000000';
  ctx.fill();

  // Purple gradient fill matching public/scanmenu-logo.svg
  ctx.save();
  traceRoundedRect(ctx, x, y, badgeSize, badgeSize, radius);
  const grad = ctx.createLinearGradient(x, y, x + badgeSize, y + badgeSize);
  grad.addColorStop(0, '#7C3AED');
  grad.addColorStop(1, '#4C1D95');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();

  // Exact vector strokes from public/scanmenu-logo.svg (viewBox 0 0 100 100)
  const scale = badgeSize / 100;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const framePath = new Path2D(
    'M17 34V25a8 8 0 0 1 8-8h9M66 17h9a8 8 0 0 1 8 8v9M83 66v9a8 8 0 0 1-8 8h-9M34 83h-9a8 8 0 0 1-8-8v-9'
  );
  ctx.lineWidth = 7;
  ctx.stroke(framePath);

  const sPath = new Path2D(
    'M63 36C58 29 37 29 37 41C37 52 63 47 63 59C63 71 41 72 36 63'
  );
  ctx.lineWidth = 10;
  ctx.stroke(sPath);

  ctx.restore();
}

export async function generateQRDataURL(url: string, size = 1024): Promise<string> {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
  const moduleCount = qr.modules.size;
  const quietModules = 2.5;
  const totalModules = moduleCount + quietModules * 2;
  const moduleSize = size / totalModules;
  const offset = quietModules * moduleSize;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return QRCode.toDataURL(url, {
      width: size,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    });
  }

  // White background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const centerX = size / 2;
  const centerY = size / 2;
  const matrixPx = moduleCount * moduleSize;
  // Keep badge comfortably within EC Level H (~30%) budget for instant scanning
  const badgeSize = matrixPx * 0.24;
  const clearHalf = badgeSize / 2 + Math.max(moduleSize * 0.9, badgeSize * 0.06);
  const dotRadius = moduleSize * 0.465;

  // Draw circular data modules
  ctx.fillStyle = '#000000';
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (isInsideFinder(row, col, moduleCount)) continue;
      if (!qr.modules.get(row, col)) continue;

      const cx = offset + (col + 0.5) * moduleSize;
      const cy = offset + (row + 0.5) * moduleSize;

      // Skip dots overlapping the center logo clearance zone
      if (
        Math.abs(cx - centerX) < clearHalf + dotRadius * 0.35 &&
        Math.abs(cy - centerY) < clearHalf + dotRadius * 0.35
      ) {
        continue;
      }

      ctx.beginPath();
      ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw three rounded finder eyes
  drawFinderPattern(ctx, offset, offset, moduleSize);
  drawFinderPattern(ctx, offset + (moduleCount - FINDER_SIZE) * moduleSize, offset, moduleSize);
  drawFinderPattern(ctx, offset, offset + (moduleCount - FINDER_SIZE) * moduleSize, moduleSize);

  // Draw centered ScanMenu badge
  drawScanMenuBadge(ctx, centerX, centerY, badgeSize, moduleSize);

  return canvas.toDataURL('image/png');
}

export async function downloadQR(url: string, filename: string): Promise<void> {
  const dataUrl = await generateQRDataURL(url);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
