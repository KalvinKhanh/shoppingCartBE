import express from 'express'
import userRouter from './routes/users.routers'
import databaseServices from './services/database.services'
import { Request, Response, NextFunction } from 'express'
import { defaultErrorHandler } from './middlewares/error.middleware'
import mediaRouter from './routes/medias.routers'
import { initFolder } from './utils/file'
import staticRouter from './routes/static.routers'
import dotenv from 'dotenv'
import { MongoClient } from 'mongodb'
dotenv.config()

//dùng express tạo server(app)
const app = express()
const PORT = process.env.PORT || 3000

initFolder()
databaseServices.connect().then(() => {
  databaseServices.indexUsers()
  databaseServices.indexRefreshTokens()
}) //kết nối với mongoDB
app.use(express.json()) //server dùng middlewares biến đổi các chuỗi json gửi lên server
//handler
//server dùng userRouter
app.use('/users', userRouter)
app.use('/medias', mediaRouter)
app.use('/static', staticRouter) //serving
// server mở ở PORT 3000
//http://localhost:3000/users/login req.body {mail và password}
app.use(defaultErrorHandler)
app.listen(PORT, () => {
  console.log('SERVER BE đang chạy ở PORT: ' + PORT)
})
