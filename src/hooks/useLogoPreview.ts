import { useQuery } from "@tanstack/react-query";

import { logosApi } from "../api/logos";
import type { LogoVersion } from "../types";

/**
 * URL firmada (temporal) de una imagen de diseño.
 * Las URL de descarga duran 5 minutos, por eso se refrescan antes.
 */
export function useLogoPreviewUrl(
  logoId?: string,
  versionId?: string | null,
  fileId?: string | null,
) {
  return useQuery({
    queryKey: ["logos", "preview", logoId, versionId, fileId],
    queryFn: async () =>
      (await logosApi.getFileDownloadUrl(logoId!, versionId!, fileId!)).url,
    enabled: Boolean(logoId && versionId && fileId),
    staleTime: 4 * 60 * 1000,
    gcTime: 4 * 60 * 1000,
    retry: false,
  });
}

/**
 * Imagen principal de la versión más reciente que tenga imagen.
 */
export function useLogoPrimaryImage(logoId?: string, enabled = true) {
  const detail = useQuery({
    queryKey: ["logos", logoId],
    queryFn: () => logosApi.findOne(logoId!),
    enabled: Boolean(logoId) && enabled,
    staleTime: 5 * 60 * 1000,
  });

  const target = pickPrimaryImage(detail.data?.versions ?? []);

  const url = useLogoPreviewUrl(
    enabled ? logoId : undefined,
    target?.versionId,
    target?.fileId,
  );

  return {
    url: url.data ?? null,
    isLoading: detail.isLoading || url.isLoading,
  };
}

function pickPrimaryImage(versions: LogoVersion[]) {
  const sorted = [...versions].sort((a, b) => b.version - a.version);

  for (const version of sorted) {
    const images = version.files.filter((file) => file.type === "IMAGE");
    const file = images.find((entry) => entry.isPrimary) ?? images[0];

    if (file) return { versionId: version.id, fileId: file.id };
  }

  return null;
}
