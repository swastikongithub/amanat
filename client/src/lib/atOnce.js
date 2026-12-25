import { useState } from 'react'

// What someone just pressed shows at once, and stays until the server has answered. If it was not saved, the old answer comes back.
// const [shown, show] = useAtOnce(saved)     show(next, save.mutateAsync(...))
export function useAtOnce(saved) {
  const [pressed, setPressed] = useState(null)
  const show = (value, answer) => {
    const mine = { value }
    setPressed(mine)
    // A later press is not forgotten when the answer to an earlier one comes.
    const settle = () => setPressed((now) => (now === mine ? null : now))
    answer.then(settle, settle)
  }
  return [pressed ? pressed.value : saved, show]
}
