type ProductImageSource = {
  photo_path?: string | null;
  image_path?: string | null;
  image_url?: string | null;
  imageUrl?: string | null;
  image?: string | null;
} | null | undefined;

export function resolveProductImageSrc(product: ProductImageSource | string, bucket = "products") {
  const rawValue = typeof product === "string"
    ? product
    : product?.imageUrl ?? product?.image_url ?? product?.image_path ?? product?.photo_path ?? product?.image;

  if (!rawValue) {
    return null;
  }

  if (rawValue.startsWith("http://") || rawValue.startsWith("https://")) {
    return rawValue;
  }

  const normalizedPath = rawValue.replace(/^\/?products\//, "");

  return normalizedPath ? { bucket, path: normalizedPath } : null;
}