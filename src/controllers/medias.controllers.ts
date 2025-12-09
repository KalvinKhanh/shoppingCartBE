import { NextFunction, Request, Response } from 'express'
import HTTP_STATUS from '~/constants/httpStatus'
import MediaService from '~/services/medias.services'

export const uploadImageController = async (
  req: Request,
  res: Response, //
  next: NextFunction
) => {
  //khi người ta upload hình lên th2i mình sẽ kiểm tra bằng formidable
  //__dirname: chứa đường dẫn tuyệt đối đến thư mục chứa file chạy
  //path.resolve('upload'): đường dẫn mà mình muốn làm chỗ lưu file
  const urlImage = await MediaService.handleUploadImage(req)
  res.status(HTTP_STATUS.OK).json({
    message: 'Upload file successfully',
    urlImage
  })
}

export const uploadVideoController = async (
  req: Request,
  res: Response, //
  next: NextFunction
) => {
  //khi người ta upload hình lên th2i mình sẽ kiểm tra bằng formidable
  //__dirname: chứa đường dẫn tuyệt đối đến thư mục chứa file chạy
  //path.resolve('upload'): đường dẫn mà mình muốn làm chỗ lưu file
  const urlVideo = await MediaService.handleUploadVideo(req)
  res.status(HTTP_STATUS.OK).json({
    message: 'Upload file successfully',
    urlVideo
  })
}
