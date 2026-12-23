import MongoStore from 'connect-mongo'
import session from 'express-session'
import mongoose from 'mongoose'
import { RULES } from '../config/rules.js'

export const COOKIE = 'amanat.sid'

export const createStore = () => MongoStore.create({
  client: mongoose.connection.getClient(),
  dbName: mongoose.connection.name,
  touchAfter: 24 * 60 * 60,
})

export const sessions = (env, store) => session({
  name: COOKIE,
  secret: env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  store,
  // "lax" lets the cookie come along when Google sends the person back to us.
  cookie: { path: '/api', httpOnly: true, sameSite: 'lax', secure: env.APP_URL.startsWith('https:'), maxAge: RULES.sessionMs },
})
