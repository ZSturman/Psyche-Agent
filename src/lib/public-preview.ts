/** The public site exposes the tools that run entirely in the visitor's browser. */
export const isPublicPreview = process.env.NEXT_PUBLIC_PREVIEW_MODE === '1';
