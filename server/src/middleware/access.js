import { User } from '../models/User.js'
import { HttpError } from './errors.js'

export const staffRole = (env, email) =>
  env.ADMIN_EMAILS.includes(email) ? 'admin' : env.REVIEWER_EMAILS.includes(email) ? 'reviewer' : null

const activeUser = (id) => (id ? User.findOne({ _id: id, status: 'active' }) : null)

export const loadPeople = ({ env, now }) => async (req, res, next) => {
  // The staff sign-in is separate from the public one, and ends sooner.
  if (req.session.staff?.until < now()) delete req.session.staff
  const [user, staff] = await Promise.all([activeUser(req.session.userId), activeUser(req.session.staff?.userId)])
  const role = staff && staffRole(env, staff.email)
  req.user = user
  req.staff = role ? { user: staff, role } : null
  next()
}

export const requireUser = (req, res, next) => next(req.user ? undefined : new HttpError(401, 'sign_in'))

export const requireStaff = (...roles) => (req, res, next) => {
  if (roles.includes(req.staff?.role)) return next()
  next(new HttpError(req.user || req.session.staff ? 403 : 401, 'staff_only'))
}
