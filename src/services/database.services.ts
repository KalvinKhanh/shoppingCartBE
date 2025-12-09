import { Collection, Db, MongoClient } from 'mongodb'
import dotenv from 'dotenv'
import User from '~/models/schemas/User.schema'
import RefreshToken from '~/models/schemas/RefreshToken.schema'
dotenv.config() //kết nối với file .env

const uri = `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@shoppingcardcluster.isgpn.mongodb.net/?retryWrites=true&w=majority&appName=shoppingCardCluster`

class DatabaseServices {
  private client: MongoClient
  private db: Db
  constructor() {
    this.client = new MongoClient(uri)
    this.db = this.client.db(process.env.DB_NAME)
  }
  async connect() {
    try {
      await this.db.command({ ping: 1 })
      console.log('Pinged your deployment. You successfully connected to MongoDB!')
    } catch (error) {
      console.log(error)
      throw error
    }
  }
  //accessor property
  get users(): Collection<User> {
    return this.db.collection(process.env.DB_USERS_COLLECTION as string)
  }

  get refresh_tokens(): Collection<RefreshToken> {
    return this.db.collection(process.env.DB_REFRESH_TOKENS_COLLECTION as string)
  }

  //tạo index
  async indexUsers() {
    const exists = await this.users.indexExists(['_id_', 'username_1', 'email_1', 'email_1_password_1'])
    if (!exists) {
      await this.users.createIndex({ username: 1 }, { unique: true })
      await this.users.createIndex({ email: 1 }, { unique: true })
      await this.users.createIndex({ email: 1, password: 1 })
    }
  }
  async indexRefreshTokens() {
    const exists = await this.users.indexExists(['id', 'token_1', 'exp_1'])
    if (!exists) {
      await this.refresh_tokens.createIndex({ token: 1 }, { unique: true })
      await this.refresh_tokens.createIndex({ exp: 1 }, { expireAfterSeconds: 0 }) //TTL index
    }
  }
}
// Create a MongoClient with a MongoClientOptions object to set the Stable API version
//tạo bản thể instance
const databaseServices = new DatabaseServices()
export default databaseServices
