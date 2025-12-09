import { Request, NextFunction, Response } from 'express'
import {
  ChangePasswordRequestBody,
  emailVerifyRequestQuery,
  ForgotPasswordRequestBody,
  LoginRequestBody,
  LogoutRequestBody,
  RefreshTokenRequestBody,
  RegisterRequestBody,
  ResetPasswordRequestBody,
  TokenPayload,
  UpdateMeRequestBody,
  VerifyForgotPasswordTokenRequestBody
} from '~/models/requests/users.request'
import usersServices from '~/services/users.services'
import { ParamsDictionary } from 'express-serve-static-core'
import { ErrorWithStatus } from '~/models/Errors'
import HTTP_STATUS from '~/constants/httpStatus'
import { USERS_MESSAGES } from '~/constants/messages'
import { UserVerifyStatus } from '~/constants/enums'
import RefreshToken from '~/models/schemas/RefreshToken.schema'

//controller là handler có nhiệm vụ tập kết dữ liệu từ người dùng và phân phát
//các services đúng chỗ

//controller là nơi tập kết và xử lý logic cho các dữ liệu nhận được
// trong controller các dữ liệu đều phải clean

export const registerController = async (
  req: Request<ParamsDictionary, any, RegisterRequestBody>,
  res: Response,
  next: NextFunction
) => {
  const { email } = req.body
  //gọi services và tạo user từ email,password trong req.body
  //lưu vào users collection của mongoDB

  //kiểm tra email được gửi lên có tồn tại chưa
  const isDup = await usersServices.checkEmailExist(email)
  if (isDup) {
    throw new ErrorWithStatus({
      status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
      message: USERS_MESSAGES.EMAIL_ALREADY_EXISTS
    })
  }
  const result = await usersServices.register(req.body)
  res.status(201).json({
    message: USERS_MESSAGES.REGISTER_SUCCESS,
    data: result
  })
}

export const loginController = async (
  req: Request<ParamsDictionary, any, LoginRequestBody>,
  res: Response,
  next: NextFunction
) => {
  //dùng email và password để tìm user đang sở hữu chúng
  //nếu có user đó tồn tại nghĩa là đăng nhập thành công
  const { email, password } = req.body
  //vào database tìm
  const result = await usersServices.login({ email, password })
  //
  res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.LOGIN_SUCCESS,
    result //là ac và rf
  })
}

export const logoutController = async (
  req: Request<ParamsDictionary, any, LogoutRequestBody>,
  res: Response,
  next: NextFunction
) => {
  const { refresh_token } = req.body
  //so user_id trong payload của ac và rfcó phải là 1 không
  const { user_id: user_id_at } = req.decode_authorization as TokenPayload
  const { user_id: user_id_rf } = req.decode_refresh_token as TokenPayload
  if (user_id_at != user_id_rf) {
    throw new ErrorWithStatus({
      status: HTTP_STATUS.UNAUTHORIZED, //401
      message: USERS_MESSAGES.REFRESH_TOKEN_IS_INVALID
    })
  }
  //nếu khớp mã, thì kiểm tra rf có trong database hay không ?
  await usersServices.checkRefreshToken({
    user_id: user_id_at,
    refresh_token
  })
  //nếu có thì mình mới logout(xóa refreshToken)
  await usersServices.logout(refresh_token)
  res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.LOGOUT_SUCCESS
  })
}

//
export const emailVerifyController = async (
  req: Request<ParamsDictionary, any, any, emailVerifyRequestQuery>,
  res: Response,
  next: NextFunction
) => {
  //vào tới controller thì nghĩa là email_verify_token đã được xác thực
  const { email_verify_token } = req.query
  const { user_id } = req.decode_email_verify_token as TokenPayload
  //kiểm tra xem user_id và email_verify_token có tồn tại trong database hay không ?
  const user = await usersServices.checkEmailVerifyToken({
    user_id,
    email_verify_token
  })
  //kiểm tra xem người dùng có phải là unverify không ?
  if (user.verify == UserVerifyStatus.Verified) {
    res.status(HTTP_STATUS.OK).json({
      message: USERS_MESSAGES.EMAIL_HAS_BEEN_VERIFIED
    })
  } else if (user.verify == UserVerifyStatus.Banned) {
    res.status(HTTP_STATUS.OK).json({
      message: USERS_MESSAGES.EMAIL_HAS_BEEN_BANNED
    })
  } else {
    //tiến hành verify
    const result = await usersServices.verifyEmail(user_id)
    res.status(HTTP_STATUS.OK).json({
      message: USERS_MESSAGES.EMAIL_VERIFY_SUCCESS,
      result //ac và rf để ngta đăng nhập
    })
  }
  //tiến hành verify email
}

export const resendEmailVerifyToken = async (
  req: Request<ParamsDictionary, any, any>,
  res: Response,
  next: NextFunction
) => {
  const { user_id } = req.decode_authorization as TokenPayload
  // dùng user_id tìm thằng user đó
  const user = await usersServices.findUserById(user_id)
  //kiểm tra xem thằng user đó đã bị xóa khỏi hệ thống chưa
  //nếu user này đã verify rồi thì
  if (user.verify == UserVerifyStatus.Verified) {
    res.status(HTTP_STATUS.ACCEPTED).json({
      message: USERS_MESSAGES.EMAIL_HAS_BEEN_VERIFIED
    })
  } else if (user.verify == UserVerifyStatus.Banned) {
    res.status(HTTP_STATUS.ACCEPTED).json({
      message: USERS_MESSAGES.ACCOUNT_HAS_BEEN_BANNED
    })
  } else {
    //tiến hành tạo email_verify_token, lưu gửi cho người ta
    await usersServices.resendEmailVerify(user_id)
    res.status(HTTP_STATUS.OK).json({
      message: USERS_MESSAGES.RESEND_EMAIL_VERIFY_TOKEN_SUCCESS
    })
  }
  //kiểm tra xem user_id đã verify chưa, chưa thì mới tạo token và send
}

export const forgotPasswordController = async (
  req: Request<ParamsDictionary, any, ForgotPasswordRequestBody>,
  res: Response,
  next: NextFunction
) => {
  const { email } = req.body
  //dùng email để tìm user này là ai
  const hashUser = await usersServices.checkEmailExist(email)
  if (!hashUser) {
    throw new ErrorWithStatus({
      status: HTTP_STATUS.NOT_FOUND, //404
      message: USERS_MESSAGES.USER_NOT_FOUND
    })
  } else {
    //nếu có user từ email này thì mình tạo token và gửi link vào email cho nó
    await usersServices.forgotPassword(email)
    res.status(HTTP_STATUS.OK).json({
      message: USERS_MESSAGES.CHECK_EMAIL_TO_RESET_PASSWORD
    })
  }
}

export const verifyForgotPasswordTokenController = async (
  req: Request<ParamsDictionary, any, VerifyForgotPasswordTokenRequestBody>,
  res: Response,
  next: NextFunction
) => {
  //FE gửi mã forgot_password_token để nhờ mình xác minh
  //mình đã xác minh forgot_password_token là chuẩn ở middleware
  //giờ mình xác minh forgot_password_token còn hiệu lực với user_id
  const { user_id } = req.decode_forgot_password_token as TokenPayload
  const { forgot_password_token } = req.body
  const result = await usersServices.checkForgotPasswordToken({
    user_id, //
    forgot_password_token
  })
  res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.VERIFY_FORGOT_PASSWORD_TOKEN_SUCCESS
  })
}

export const resetPasswordController = async (
  req: Request<ParamsDictionary, any, ResetPasswordRequestBody>,
  res: Response,
  next: NextFunction
) => {
  //FE gửi mã forgot_password_token để nhờ mình xác minh
  //mình đã xác minh forgot_password_token là chuẩn ở middleware
  //giờ mình xác minh forgot_password_token còn hiệu lực với user_id
  const { user_id } = req.decode_forgot_password_token as TokenPayload
  const { forgot_password_token, password } = req.body
  const result = await usersServices.checkForgotPasswordToken({
    user_id, //
    forgot_password_token
  })
  //reset password nếu token ok
  await usersServices.resetPassword({ user_id, password })
  res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.RESET_PASSWORD_SUCCESS
  })
}

export const getMeController = async (
  req: Request<ParamsDictionary, any, any>, //
  res: Response,
  next: NextFunction
) => {
  //dùng user_id tìm user và loại bỏ một vài thông tin nhạy cảm
  //trước khi res cho người dùng
  const { user_id } = req.decode_authorization as TokenPayload
  const userInfor = await usersServices.getMe(user_id)

  res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.GET_PROFILE_SUCCESS,
    userInfor
  })
}

export const updateMeController = async (
  req: Request<ParamsDictionary, any, UpdateMeRequestBody>, //
  res: Response,
  next: NextFunction
) => {
  //người dùng truyền lên access_token để mình biết họ là ai
  const { user_id } = req.decode_authorization as TokenPayload
  //update những gì mà họ cung cấp trong body
  const payload = req.body
  //
  const isVerified = await usersServices.checkEmailVerify(user_id)
  if (!isVerified) {
    throw new ErrorWithStatus({
      status: HTTP_STATUS.FORBIDDEN, //403
      message: USERS_MESSAGES.USER_NOT_VERIFIED
    })
  }
  //nếu đã verify thì tiến hành cập nhật
  const userInfor = await usersServices.updateMe({ user_id, payload })
  res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.UPDATE_PROFILE_SUCCESS,
    userInfor
  })
}

export const changePasswordController = async (
  req: Request<ParamsDictionary, any, ChangePasswordRequestBody>, //
  res: Response,
  next: NextFunction
) => {
  //lấy user_id để biết cập nhật ai
  const { user_id } = req.decode_authorization as TokenPayload
  //lấy old_password, password, confirm_password
  const { old_password, password } = req.body
  //tiến hành đổi mật khẩu cho user của user_id này
  await usersServices.changePassword({
    user_id,
    old_password,
    password
  })
  //thông báo
  res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.CHANGE_PASSWORD_SUCCESS
  })
}

export const refreshTokenController = async (
  req: Request<ParamsDictionary, any, RefreshTokenRequestBody>, //
  res: Response,
  next: NextFunction
) => {
  //kiểm tra xem mã có trong database hay không (còn hiệu lực không)
  const { user_id, exp } = req.decode_refresh_token as TokenPayload
  const { refresh_token } = req.body
  await usersServices.checkRefreshToken({ user_id, refresh_token })
  //tiến hành mình tạo ac và rf mới
  const result = await usersServices.refreshToken({ user_id, refresh_token, exp })
  //trả cho người dùng
  res.status(HTTP_STATUS.OK).json({
    message: USERS_MESSAGES.REFRESH_TOKEN_SUCCESS,
    result // ac và rf mới
  })
}
