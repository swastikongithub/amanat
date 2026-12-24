import { Route, Routes, useParams } from 'react-router'
import { usePg, usePgs, useStay } from '../lab.jsx'
const Find = () => <h1>{usePgs().total}</h1>
const One = () => <h1>{usePg(useParams().id).name}</h1>
const Me = () => <h1>{useStay().movedIn}</h1>
export default () => <Routes><Route index element={<Find />} /><Route path="pgs/:id" element={<One />} /><Route path="me" element={<Me />} /></Routes>
