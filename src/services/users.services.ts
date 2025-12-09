import User from '~/models/schemas/User.schema'
import databaseServices from './database.services'
import { LoginRequestBody, RegisterRequestBody, UpdateMeRequestBody } from '~/models/requests/users.request'
import { hashPassword } from '~/utils/crypto'
import { TokenType, UserVerifyStatus } from '~/constants/enums'
import { signToken, verifyToken } from '~/utils/jwt'
import dotenv from 'dotenv'
import { ErrorWithStatus } from '~/models/Errors'
import HTTP_STATUS from '~/constants/httpStatus'
import { USERS_MESSAGES } from '~/constants/messages'
import RefreshToken from '~/models/schemas/RefreshToken.schema'
import { ObjectId } from 'mongodb'
import { stat } from 'fs'
import { update } from 'lodash'
import { error } from 'console'
import { hasSubscribers } from 'diagnostics_channel'

dotenv.config()
class UsersServices {
  private signAccessToken(user_id: string) {
    return signToken({
      payload: { user_id, token_type: TokenType.AccessToken },
      privateKey: process.env.JWT_SECRECT_ACCESS_TOKEN as string,
      options: { expiresIn: process.env.ACCESS_TOKEN_EXPIRE_IN }
    })
  }

  private signRefreshToken(user_id: string, exp?: number) {
    if (exp) {
      return signToken({
        payload: { user_id, token_type: TokenType.RefreshToken, exp },
        privateKey: process.env.JWT_SECRET_REFRESH_TOKEN as string
      })
    } else {
      return signToken({
        payload: { user_id, token_type: TokenType.RefreshToken },
        privateKey: process.env.JWT_SECRET_REFRESH_TOKEN as string,
        options: { expiresIn: process.env.REFRESH_TOKEN_EXPIRE_IN }
      })
    }
  }

  //viết hàm dùng jwt để ký email_verify_token
  private signEmailVerifyToken(user_id: string) {
    return signToken({
      payload: { user_id, token_type: TokenType.EmailVerificationToken },
      privateKey: process.env.JWT_SECRET_EMAIL_VERIFY_TOKEN as string,
      options: { expiresIn: process.env.EMAIL_VERIFY_TOKEN_EXPIRE_IN }
    })
  }

  private signForgotPasswordToken(user_id: string) {
    return signToken({
      payload: { user_id, token_type: TokenType.ForgotPasswordToken },
      privateKey: process.env.JWT_SECRECT_FORGOT_PASSWORD_TOKEN as string,
      options: { expiresIn: process.env.EMAIL_FORGOT_PASSWORD_TOKEN_EXPIRE_IN }
    })
  }

  private decodeRefreshToken(refresh_token: string) {
    return verifyToken({
      token: refresh_token,
      privateKey: process.env.JWT_SECRET_REFRESH_TOKEN as string
    })
  }
  async checkEmailExist(email: string) {
    //tìm user nào đang xài email đó ko có user thì nghĩa là không có ai sài
    const user = await databaseServices.users.findOne({ email })
    return Boolean(user)
  }

  async register(payload: RegisterRequestBody) {
    let user_id = new ObjectId()
    const email_verify_token = await this.signEmailVerifyToken(user_id.toString())
    //gọi database và tạo user từ email và password xong nhét vào
    //collection users
    const result = await databaseServices.users.insertOne(
      new User({
        _id: user_id,
        username: `user${user_id.toString()}`,
        email_verify_token,
        ...payload,
        password: hashPassword(payload.password),
        date_of_birth: new Date(payload.date_of_birth) //overwrite: ghi đè
      })
    )
    // const user_id = result.insertedId.toString()
    //tạo access và refresh token
    const [access_token, refresh_token] = await Promise.all([
      this.signAccessToken(user_id.toString()),
      this.signRefreshToken(user_id.toString())
    ])
    //ký thêm email_verify_token gửi vào email của người đăng kí
    console.log(`gửi mail link xác thực sau: 
      http://localhost:3000/users/verify-email/?email_verify_token=${email_verify_token}  
      `)

    const { iat, exp } = await this.decodeRefreshToken(refresh_token)
    await databaseServices.refresh_tokens.insertOne(
      new RefreshToken({
        token: refresh_token,
        user_id: new ObjectId(user_id),
        iat,
        exp
      })
    )
    //
    return {
      access_token,
      refresh_token
    }
  }

  async login({ email, password }: LoginRequestBody) {
    // vào database tìm user sở hữu 2 thông tin cùng lúc
    const user = await databaseServices.users.findOne({
      email,
      password: hashPassword(password)
    })
    //email và password không tìm được user => email và password sai
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
        message: USERS_MESSAGES.EMAIL_OR_PASSWORD_IS_INCORRECT
      })
    }
    //nếu qua if thì nghĩa là óc user => đúng
    //tạo ac và rf token
    const user_id = user._id.toString()
    const [access_token, refresh_token] = await Promise.all([
      this.signAccessToken(user_id),
      this.signRefreshToken(user_id)
    ])
    //lưu rf
    const { iat, exp } = await this.decodeRefreshToken(refresh_token)
    await databaseServices.refresh_tokens.insertOne(
      new RefreshToken({
        token: refresh_token,
        user_id: new ObjectId(user_id),
        iat,
        exp
      })
    )
    //ném ra object có 2 token
    return {
      access_token,
      refresh_token
    }
  }

  async checkRefreshToken({ user_id, refresh_token }: { user_id: string; refresh_token: string }) {
    const refreshToken = await databaseServices.refresh_tokens.findOne({
      user_id: new ObjectId(user_id),
      token: refresh_token
    })
    if (!refreshToken) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNAUTHORIZED, //401
        message: USERS_MESSAGES.REFRESH_TOKEN_IS_INVALID
      })
    }
    return refreshToken
  }

  async findUserById(user_id: string) {
    const user = await databaseServices.users.findOne({ _id: new ObjectId(user_id) })
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.NOT_FOUND, //404
        message: USERS_MESSAGES.USER_NOT_FOUND
      })
    }
    return user //thay cho true
  }

  async logout(refresh_token: string) {
    await databaseServices.refresh_tokens.deleteOne({
      token: refresh_token
    })
  }

  async checkEmailVerifyToken(
    { user_id, email_verify_token }: { user_id: string; email_verify_token: string } //
  ) {
    //tìm user bằng user_id và email_verify_token
    const user = await databaseServices.users.findOne({
      _id: new ObjectId(user_id),
      email_verify_token
    })
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNPROCESSABLE_ENTITY, //422
        message: USERS_MESSAGES.EMAIL_VERIFY_TOKEN_IS_INVALID
      })
    }
    //
    return user // return ra ngoài để kiểm tra xem có verify hay không ?
  }

  async checkForgotPasswordToken({
    user_id, //
    forgot_password_token
  }: {
    user_id: string
    forgot_password_token: string
  }) {
    //dùng 2 thông tin trên để tìm user
    //tìm được thì token oke
    //không thì throw với thông báo "token invalid"
    const user = await databaseServices.users.findOne({
      _id: new ObjectId(user_id),
      forgot_password_token
    })
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNAUTHORIZED,
        message: USERS_MESSAGES.FORGOT_PASSWORD_TOKEN_IS_INVALID
      })
    }
    //nếu mà có thì
    return user
  }

  async checkEmailVerify(user_id: string): Promise<boolean> {
    const user = await databaseServices.users.findOne({ _id: new ObjectId(user_id) })
    return user?.verify == UserVerifyStatus.Verified
  }

  async verifyEmail(user_id: string) {
    //gọi hàm này khi đã kiểm tra email_verify_token đúng mã
    //đúng người dùng
    //cập nhật trạng thái cho account
    await databaseServices.users.updateOne(
      {
        _id: new ObjectId(user_id)
      },
      [
        {
          $set: {
            verify: UserVerifyStatus.Verified, //
            email_verify_token: '',
            updated_at: '$$NOW'
          }
        }
      ]
    )
    //ký lại access và rf
    const [access_token, refresh_token] = await Promise.all([
      this.signAccessToken(user_id.toString()),
      this.signRefreshToken(user_id.toString())
    ])
    const { iat, exp } = await this.decodeRefreshToken(refresh_token)
    //lưu refresh_token
    await databaseServices.refresh_tokens.insertOne(
      new RefreshToken({
        token: refresh_token,
        user_id: new ObjectId(user_id),
        iat,
        exp
      })
    )
    //
    return {
      access_token,
      refresh_token
    }
  }

  async resendEmailVerify(user_id: string) {
    const email_verify_token = await this.signEmailVerifyToken(user_id.toString())

    //đã lưu vào database
    await databaseServices.users.updateOne(
      {
        _id: new ObjectId(user_id)
      },
      [
        {
          $set: {
            email_verify_token,
            update_at: '$$NOW'
          }
        }
      ]
    )
    console.log(`gửi mail link xác thực sau: 
      http://localhost:3000/users/verify-email/?email_verify_token=${email_verify_token}  
      `)
  }

  async forgotPassword(email: string) {
    //dùng email tìm user lấy _id tạo forgot_password_token
    const user = await databaseServices.users.findOne({ email })
    if (user) {
      const user_id = user._id.toString()
      //ký forgot_password_token
      const forgot_password_token = await this.signForgotPasswordToken(user_id)
      //lưu vào database
      await databaseServices.users.updateOne(
        {
          _id: new ObjectId(user_id)
        },
        [
          {
            $set: {
              forgot_password_token,
              updated_at: '$$NOW'
            }
          }
        ]
      )
      //gửi email cái link cho người dùng
      console.log(`gửi mail link xác thực sau: 
        http://localhost:8000/reset-password/?forgot_password_token=${forgot_password_token}  
        `)
    }
  }

  async resetPassword({ user_id, password }: { user_id: string; password: string }) {
    await databaseServices.users.updateOne(
      {
        _id: new ObjectId(user_id) //
      }, //
      [
        {
          $set: {
            password: hashPassword(password),
            forgot_password_token: '',
            updated_at: '$$NOW'
          }
        }
      ]
    )
  }

  async getMe(user_id: string) {
    const user = await databaseServices.users.findOne(
      {
        _id: new ObjectId(user_id) //
      },
      {
        projection: {
          password: 0,
          email_verify_token: 0,
          forgot_password_token: 0
        }
      }
    )
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.NOT_FOUND,
        message: USERS_MESSAGES.USER_NOT_FOUND
      })
    }
    return user
  }

  async updateMe({ user_id, payload }: { user_id: string; payload: UpdateMeRequestBody }) {
    //payload này có 2 khuyết điểm
    //1.mình không biết người dùng truyền lên cái gì
    //2.nếu có truyền lên date_of_birth thì nó là string => date
    const _payload = payload.date_of_birth //
      ? { ...payload, date_of_birth: new Date(payload.date_of_birth) }
      : payload
    //3.nếu có truyền lên username thì mình phải cho username là unique
    if (_payload.username) {
      //tìm xem có ai bị trùng không
      const user = await databaseServices.users.findOne({ username: _payload.username })
      if (user) {
        throw new ErrorWithStatus({
          status: HTTP_STATUS.UNPROCESSABLE_ENTITY,
          message: USERS_MESSAGES.USERNAME_ALREADY_EXISTS
        })
      }
    }
    //vượt qua 2 cái chướng ngại vật đó thì update thôi
    const userInfor = await databaseServices.users.findOneAndUpdate(
      { _id: new ObjectId(user_id) }, //
      [
        {
          $set: {
            ..._payload,
            updated_at: '$$NOW'
          }
        }
      ],
      {
        returnDocument: 'after',
        projection: {
          password: 0,
          email_verify_token: 0,
          forgot_password_token: 0
        }
      }
    )
    return userInfor // trả ra cho controller dùng
  }

  async changePassword({
    user_id,
    old_password,
    password //
  }: {
    user_id: string
    old_password: string
    password: string
  }) {
    const user = await databaseServices.users.findOne({
      _id: new ObjectId(user_id),
      password: hashPassword(old_password)
    })
    //nếu mà không có user nào khớp
    if (!user) {
      throw new ErrorWithStatus({
        status: HTTP_STATUS.UNAUTHORIZED,
        message: USERS_MESSAGES.USER_NOT_FOUND
      })
    }
    //nếu mà tìm được user từ password cũ thì tiến hành cập nhật
    await databaseServices.users.updateOne(
      {
        _id: new ObjectId(user_id)
      },
      [
        {
          $set: {
            password: hashPassword(password),
            updated_at: '$$NOW'
          }
        }
      ]
    )
  }

  async refreshToken({
    user_id,
    refresh_token, //
    exp
  }: {
    user_id: string
    refresh_token: string
    exp: number
  }) {
    //tạo 2 ac và rf (chưa tính đến vấn đề route timing)
    const [access_token, new_refresh_token] = await Promise.all([
      this.signAccessToken(user_id),
      this.signRefreshToken(user_id, exp)
    ])
    //xóa mã cũ
    await databaseServices.refresh_tokens.deleteOne({ token: refresh_token })
    const { iat } = await this.decodeRefreshToken(refresh_token)
    //lưu mã mới
    await databaseServices.refresh_tokens.insertOne(
      new RefreshToken({
        token: new_refresh_token,
        user_id: new ObjectId(user_id),
        iat,
        exp
      })
    )
    //ném ra ac và rf token mới
    return {
      access_token,
      refresh_token: new_refresh_token
    }
  }
}
//tạo instace
const usersServices = new UsersServices()
export default usersServices
