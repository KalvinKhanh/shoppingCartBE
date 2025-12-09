import { Request } from 'express'
import sharp from 'sharp'
import { UPLOAD_IMAGE_DIR } from '~/constants/dir'
import { getNameFromFullnameFile, handleUploadImage, handleUploadVideo } from '~/utils/file'
import fs from 'fs'
import { MediaType } from '~/constants/enums'
import { Media } from '~/models/Other'
import { isProduction } from '~/constants/config'
import dotenv from 'dotenv'
dotenv.config()
class MediaService {
  async handleUploadImage(req: Request) {
    const files = await handleUploadImage(req) //lấy file trong req
    const result = await Promise.all(
      files.map(async (file) => {
        //độ lại tên của file
        const newFilename = getNameFromFullnameFile(file.newFilename) + '.jpg'
        const newPath = UPLOAD_IMAGE_DIR + '/' + newFilename
        const infor = await sharp(file.filepath).jpeg().toFile(newPath)
        //xóa bức hình trong thư mục tạm
        fs.unlinkSync(file.filepath)
        const urlImage: Media = {
          url: isProduction
            ? `${process.env.HOST}/static/image/${newFilename}`
            : `http://localhost:${process.env.POST}/static/image/${newFilename}`, //
          type: MediaType.Image
        }
        return urlImage
      })
    )
    return result
  }

  async handleUploadVideo(req: Request) {
    const files = await handleUploadVideo(req) //lấy file trong req
    const result = await Promise.all(
      files.map(async (file) => {
        const urlVideo: Media = {
          url: isProduction
            ? `${process.env.HOST}/static/video/${file.newFilename}`
            : `http://localhost:${process.env.POST}/static/video/${file.newFilename}`, //
          type: MediaType.Video
        }
        return urlVideo
      })
    )

    return result
  }
}

const mediasServices = new MediaService()
export default mediasServices
