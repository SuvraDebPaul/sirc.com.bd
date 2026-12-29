// tests/stubs/cloudinary.ts
// The real picture and file helpers, but nothing leaves this PC. `destroyed` keeps what
// would have been deleted at Cloudinary.
export * from "../../src/lib/images/cloudinary";

export const destroyed: string[] = [];

export const destroyImage = async (publicId: string) => {
  destroyed.push(publicId);
};
export const destroyImages = async (publicIds: string[]) => {
  destroyed.push(...publicIds);
};
export const destroyPrivateFile = destroyImage;
export const destroyPrivateData = destroyImage;
export const removeEmptyProductFolders = async () => {};
export const removeEmptyContentFolder = async () => {};
export const putPrivateData = async () => {
  throw new Error("Uploads are off in the tests");
};
export const getPrivateData = putPrivateData;
export const listPrivateData = async () => [];
