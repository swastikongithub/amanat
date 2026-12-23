import mongoose from 'mongoose'

// An unknown field is a mistake or an attack, so refuse it loudly.
// Every model imports mongoose from here, so that this runs before any schema is made.
mongoose.set('strict', 'throw')
mongoose.set('strictQuery', 'throw')

export default mongoose
