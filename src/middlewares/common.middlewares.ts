//đây là một middleware giúp mình lọc lại req.body
//chỉ lấy những thứ minh muốn thôi, còn những cái mình không muốn thì bỏ đi
//FilterKeys<T> là mảng các key của object T nào đó

import { pick } from 'lodash'
import { Request, Response, NextFunction } from 'express'
type FilterKeys<T> = Array<keyof T>

export const filterMiddleware = <T>(filterKeys: FilterKeys<T>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    //middleware này sẽ mode lại req.body bằng những filterkeys đã liệt kê
    req.body = pick(req.body, filterKeys)
    next()
  }
}
