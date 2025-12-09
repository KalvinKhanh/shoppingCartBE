import express, { Router } from 'express'
import { UPLOAD_IMAGE_DIR } from '~/constants/dir'
import { serveImageController, serveVideoController } from '~/controllers/static.controllers'
const staticRouter = Router()
staticRouter.get('/image/:filename', serveImageController)
//:filename: laf param
staticRouter.get('/video/:filename', serveVideoController)
export default staticRouter
