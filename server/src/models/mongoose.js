import mongoose from 'mongoose'

// An unknown field is a mistake or an attack, so refuse it loudly.
// Every model imports mongoose from here, so that this runs before any schema is made.
mongoose.set('strict', 'throw')
mongoose.set('strictQuery', 'throw')

// When the database repeats a transaction, Mongoose puts the version number back. Strict mode must know that field.
mongoose.set('applyPluginsToChildSchemas', false)
mongoose.plugin((schema) => { schema.add({ __v: Number }) })

export default mongoose
