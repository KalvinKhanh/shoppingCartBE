import { getMaxListeners } from 'events'
import express, { Request, Response } from 'express'
import { wrap } from 'module'
import {
  changePasswordController,
  emailVerifyController,
  forgotPasswordController,
  getMeController,
  loginController,
  logoutController,
  refreshTokenController,
  registerController,
  resendEmailVerifyToken,
  resetPasswordController,
  updateMeController,
  verifyForgotPasswordTokenController
} from '~/controllers/users.controllers'
import { filterMiddleware } from '~/middlewares/common.middlewares'
import {
  accessTokenValidator,
  changePasswordValidator,
  emailVerifyTokenValidator,
  forgotPasswordTokenValidator,
  forgotPasswordValidator,
  loginValidator,
  refreshTokenValidator,
  registerValidator,
  resetPasswordValidator,
  updateMeValidator
} from '~/middlewares/users.middlewares'
import { UpdateMeRequestBody } from '~/models/requests/users.request'
import { wrapAsync } from '~/utils/handlers'

//dựng userRouter
const userRouter = express.Router()

/*
    desc: Register a new user
    path: /register
    method: post
    body: {
        name: string,
        email: string,
        password: string,
        confirm_password: string,
        date_of_birth: string nhưng có dạng ISO8601
    }
*/
userRouter.post('/register', registerValidator, wrapAsync(registerController))

/*desc: login
path: users/login
method: post
body: {
    email: string,
    password: string
}

*/
userRouter.post('/login', loginValidator, wrapAsync(loginController))

/*desc: logout 
path: users/logout
method: post
headers: {
    Authorization: 'Bearer <access_token>'
}
body: {
    refresh_token: string
}

*/
userRouter.post('/logout', accessTokenValidator, refreshTokenValidator, wrapAsync(logoutController))

/*desc: verify email => khi người dùng bấm vào link trong email
thì họ sẽ gửi email_verify_token thông qua query
để mình kiểm tra, vậy thì trong query sẽ có token đó
mình sẽ verify và lưu payload vào decode_email_verify_token
tạo ac và rf cho user đăng nhập (option)

path: users/verify-email/?email_verify_token=string
method: get


*/
userRouter.get('/verify-email', emailVerifyTokenValidator, wrapAsync(emailVerifyController))

/*desc: gửi lại link verify email khi người dùng nhấn vào nút gửi lại email
path: users/resend-verify-email
method: post 
headers: {Authorization: 'Bearer <access_token>'}
*/
userRouter.post('/resend-verify-email', accessTokenValidator, wrapAsync(resendEmailVerifyToken))

/*desc: thông báo bị quên mật khẩu, yêu cầu lấy lại
server kiểm tra email có tồn tại trong hệ thống không gửi link khôi phục account qua email cho người dùng
gửi lên email
path: users/forgot-password
body: {email:string}
*/
userRouter.post('/forgot-password', forgotPasswordValidator, wrapAsync(forgotPasswordController))

/*desc: verify forgot passwork token to reset password
kiểm tra xem forgot password token còn đúng và còn hiệu lực không ?
path: 'users/verify-forgot-password'
method: post
body: {
    forgot_password_token: string
}

*/

userRouter.post(
  '/verify-forgot-password',
  forgotPasswordTokenValidator, //hàm này kiểm tra forgot_password_token
  wrapAsync(verifyForgotPasswordTokenController)
) //thông báo

/*desc: reset password
method: post
path: 'users/reset-password'
body: {
    password: string,
    confirm_password: string,
    forgot_password_token: string
}

*/
userRouter.post(
  '/reset-password',
  forgotPasswordTokenValidator, // kiểm tra forgot_password_token
  resetPasswordValidator, //kiểm tra password, confirm_password
  wrapAsync(resetPasswordController)
)

/*desc: get my profile
path: users/me
method: post
headers: {
    authorization: 'Bearer <access_token>
}
*/

userRouter.post('/me', accessTokenValidator, wrapAsync(getMeController))

/*
des: update profile của user
path: '/me'
method: patch
Header: {Authorization: Bearer <access_token>}
body: {
  name?: string
  date_of_birth?: Date
  bio?: string // optional
  location?: string // optional
  website?: string // optional
  username?: string // optional
  avatar?: string // optional
  cover_photo?: string // optional}
*/

userRouter.patch(
  '/me',
  filterMiddleware<UpdateMeRequestBody>([
    'name',
    'date_of_birth',
    'bio',
    'location',
    'website',
    'avatar',
    'username',
    'cover_photo'
  ]),
  accessTokenValidator,
  updateMeValidator,
  wrapAsync(updateMeController)
)

/*desc: Change password
path: users/change-password
method: patch || put
headers: {
  Authorization: 'Bearer <access_token>'
}
body: {
  old_password: string,
  password: string,
  confirm_password: string
}

*/
userRouter.put(
  '/change-password',
  accessTokenValidator,
  changePasswordValidator, //
  wrapAsync(changePasswordController)
)

/*desc: refresh-token
khi mà access_token hết hạn thì dùng chức năng này
path: users/refresh-token
method: post
body: {
  refresh_token: string

}

*/
userRouter.post(
  '/refresh-token',
  refreshTokenValidator, //
  wrapAsync(refreshTokenController)
)
export default userRouter
