import fs from 'fs' //thư viện giúp handle các đường dẫn
import path from 'path'
import formidable, { File } from 'formidable'
import { Request } from 'express'
import { UPLOAD_IMAGE_TEMP_DIR, UPLOAD_VIDEO_DIR } from '~/constants/dir'
import { dir } from 'console'
//initFolder: hàm kiểm tra xem có folder uploads không ?
//nếu không có th2i nó tạo giúp mình
export const initFolder = () => {
  ;[UPLOAD_VIDEO_DIR, UPLOAD_IMAGE_TEMP_DIR].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      //tạo
      fs.mkdirSync(dir, {
        recursive: true
      })
    }
  })
}

//tạo hàm handleUploadSingleImage
//hàm này nhận vào req, ép req đi qua lưới lọc formidable
// chỉ lấy file image và return ra ngoài các file thu được
export const handleUploadImage = async (req: Request) => {
  //chuẩn bị lưới lọc
  const form = formidable({
    uploadDir: UPLOAD_IMAGE_TEMP_DIR,
    maxFiles: 4, //tối đa là 4 file
    keepExtensions: true, //giữ lại đuôi của file
    maxFileSize: 300 * 1024, //tối đa 300kb 1 file
    maxTotalFileSize: 300 * 1024 * 4,
    //xài option filter để kiểm tra file có phải là image không
    filter: ({ name, originalFilename, mimetype }) => {
      // name là tên của field đang chứa file
      //originalFilename: tên gốc ban đầu của file
      //mimetype: kiểu của file được up lên 'video/mp4' 'video/mkv' 'image/png' 'image/jpeg'
      const valid = name == 'image' && Boolean(mimetype?.includes('image'))
      if (!valid) {
        form.emit('error' as any, new Error('File type is not valid') as any)
      }
      return valid
    }
  })
  //mình xài cái lưới lọc trên
  return new Promise<File[]>((resolve, reject) => {
    form.parse(req, (err, fields, files) => {
      if (err) return reject(err)
      if (!files.image) return reject(new Error('Image is empty'))
      return resolve(files.image as File[])
    })
  })
}

//getNameFromFullnameFile: hàm nhận vào full tên sang.anh1.png => sang-anh1
//trả ra assc

export const handleUploadVideo = async (req: Request) => {
  //chuẩn bị lưới lọc
  const form = formidable({
    uploadDir: UPLOAD_VIDEO_DIR,
    maxFiles: 1, //tối đa là 4 file
    keepExtensions: true, //giữ lại đuôi của file
    maxFileSize: 50 * 1024 * 1024, //tối đa 50MB 1 file
    //xài option filter để kiểm tra file có phải là image không
    filter: ({ name, originalFilename, mimetype }) => {
      // name là tên của field đang chứa file
      //originalFilename: tên gốc ban đầu của file
      //mimetype: kiểu của file được up lên 'video/mp4' 'video/mkv' 'image/png' 'image/jpeg'
      const valid = name == 'video' && Boolean(mimetype?.includes('video'))
      if (!valid) {
        form.emit('error' as any, new Error('File type is not valid') as any)
      }
      return valid
    }
  })
  //mình xài cái lưới lọc trên
  return new Promise<File[]>((resolve, reject) => {
    form.parse(req, (err, fields, files) => {
      if (err) return reject(err)
      if (!files.video) return reject(new Error('video is empty'))
      return resolve(files.video as File[])
    })
  })
}

export const getNameFromFullnameFile = (filename: string) => {
  const nameArr = filename.split('.')
  nameArr.pop()
  return nameArr.join('-')
}
