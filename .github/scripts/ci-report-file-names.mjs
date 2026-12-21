function tail({ path, depth }) {
  return path
    .split('/')
    .slice(-depth)
    .join('/')
    .replaceAll(/[^\w@$()[\]./+-]/g, '_');
}

export function shortNames(paths) {
  const unique = [...new Set(paths)];
  const depths = new Map(unique.map((path) => [path, 1]));
  const namesOf = () => new Map(unique.map((path) => [path, tail({ path, depth: depths.get(path) })]));
  let names = namesOf();
  const canBeLonger = (path) => depths.get(path) < path.split('/').length;
  const clashing = () =>
    unique.filter(
      (path) => canBeLonger(path) && unique.some((other) => other !== path && names.get(other) === names.get(path)),
    );
  for (let toLengthen = clashing(); toLengthen.length > 0; toLengthen = clashing()) {
    for (const path of toLengthen) {
      depths.set(path, depths.get(path) + 1);
    }
    names = namesOf();
  }
  return names;
}
