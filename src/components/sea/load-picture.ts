/** 그리기에 바로 쓸 수 있게 다 풀린 그림 */
export type Picture = ImageBitmap | HTMLImageElement;

/**
 * 그림을 받아 뒤에서 미리 풀어 둔다. 그냥 Image 로 두면 처음 그리는 순간 화면을 멈추고 풀어서 스크롤이 끊긴다.
 */
export async function loadPicture(src: string): Promise<Picture> {
  try {
    const res = await fetch(src);
    if (!res.ok) throw new Error(String(res.status));
    return await createImageBitmap(await res.blob());
  } catch {
    const image = new Image(); // createImageBitmap 이 없는 오래된 브라우저
    image.src = src;
    await image.decode();
    return image;
  }
}
