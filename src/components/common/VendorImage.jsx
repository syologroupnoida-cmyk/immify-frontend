import { useState } from "react";
import Image from "next/image";
import { vendorFallbackImage } from "@/util/vendors";

export default function VendorImage({ src, ...props }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const imageSrc = src && src !== failedSrc ? src : vendorFallbackImage;

  return <Image {...props} src={imageSrc} onError={() => setFailedSrc(imageSrc)} />;
}
