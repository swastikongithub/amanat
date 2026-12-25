// Two papers of the same kind get a number, or nobody knows which one was opened or marked. A room or a month in the name is enough by itself.
export function fileName(file, files, t) {
  const name = t(`proof.types.${file.type}`)
  const same = files.filter((f) => f.type === file.type)
  return file.area || file.about || same.length < 2 ? name : `${name}, ${same.findIndex((f) => f.id === file.id) + 1}`
}
