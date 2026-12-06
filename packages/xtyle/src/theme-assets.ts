export type ThemeAsset =
	| { kind: "svg"; svg: string }
	| { kind: "bytes"; mime: string; bytes: Uint8Array }
	| { kind: "file"; path: string }
	| { kind: "remote"; url: string };

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function encodeBase64(bytes: Uint8Array): string {
	let out = "";
	for (let at = 0; at < bytes.length; at += 3) {
		const a = bytes[at]!;
		const b = bytes[at + 1];
		const c = bytes[at + 2];
		const triple = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
		out += BASE64[(triple >> 18) & 63]! + BASE64[(triple >> 12) & 63]!;
		out += b === undefined ? "=" : BASE64[(triple >> 6) & 63]!;
		out += c === undefined ? "=" : BASE64[triple & 63]!;
	}
	return out;
}

export function decodeBase64(text: string): Uint8Array {
	const clean = text.replace(/[^A-Za-z0-9+/]/g, "");
	const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
	let length = 0;
	for (let at = 0; at < clean.length; at += 4) {
		const quad = [0, 1, 2, 3].map((offset) => BASE64.indexOf(clean[at + offset] ?? "A"));
		const triple = (quad[0]! << 18) | (quad[1]! << 12) | (quad[2]! << 6) | quad[3]!;
		const present = Math.min(4, clean.length - at);
		if (present > 1) out[length++] = (triple >> 16) & 255;
		if (present > 2) out[length++] = (triple >> 8) & 255;
		if (present > 3) out[length++] = triple & 255;
	}
	return out.slice(0, length);
}

function utf8(bytes: Uint8Array): string {
	return new TextDecoder().decode(bytes);
}

function percentDecoded(text: string): string {
	try {
		return decodeURIComponent(text);
	} catch {
		return text;
	}
}

/**
 * What a theme's asset source is: inline SVG (raw markup or an SVG `data:` URI), inline bytes (any other `data:`
 * URI), a relative file path, or something only a network can reach.
 */
export function readThemeAsset(src: string): ThemeAsset {
	const value = src.trim();
	if (value.startsWith("<")) return { kind: "svg", svg: value };
	const data = /^data:([^;,]*)((?:;[^;,]*)*),(.*)$/s.exec(value);
	if (data) {
		const mime = (data[1] || "text/plain").toLowerCase();
		const base64 = /;base64/i.test(data[2] ?? "");
		const payload = data[3] ?? "";
		const bytes = base64 ? decodeBase64(payload) : new TextEncoder().encode(percentDecoded(payload));
		return mime === "image/svg+xml" ? { kind: "svg", svg: utf8(bytes) } : { kind: "bytes", mime, bytes };
	}
	if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith("//")) return { kind: "remote", url: value };
	return { kind: "file", path: value };
}

/** The mime type a font or image file is known by from its extension, for a relative file read off disk. */
export function assetMime(path: string): string {
	const extension = /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(path)?.[1]?.toLowerCase() ?? "";
	const known: Record<string, string> = {
		svg: "image/svg+xml",
		png: "image/png",
		jpg: "image/jpeg",
		jpeg: "image/jpeg",
		webp: "image/webp",
		ttf: "font/ttf",
		otf: "font/otf",
		woff: "font/woff",
		woff2: "font/woff2",
	};
	return known[extension] ?? "application/octet-stream";
}

export type RasterFormat = "png" | "jpeg" | "webp";

/** A raster image's format and pixel size, read from its header, or null for anything else. */
export function rasterInfo(bytes: Uint8Array): { format: RasterFormat; width: number; height: number } | null {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
		return { format: "png", width: view.getUint32(16), height: view.getUint32(20) };
	}
	if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
		let at = 2;
		while (at + 9 < bytes.length) {
			if (bytes[at] !== 0xff) return null;
			const marker = bytes[at + 1]!;
			const length = view.getUint16(at + 2);
			if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
				return { format: "jpeg", width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
			}
			at += 2 + length;
		}
		return null;
	}
	if (bytes.length >= 30 && utf8(bytes.slice(0, 4)) === "RIFF" && utf8(bytes.slice(8, 12)) === "WEBP") {
		const chunk = utf8(bytes.slice(12, 16));
		if (chunk === "VP8X") {
			const width = 1 + (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16));
			const height = 1 + (bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16));
			return { format: "webp", width, height };
		}
		if (chunk === "VP8L") {
			const bits = view.getUint32(21, true);
			return { format: "webp", width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
		}
		if (chunk === "VP8 ") {
			return { format: "webp", width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
		}
	}
	return null;
}
