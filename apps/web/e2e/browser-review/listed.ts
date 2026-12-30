import { required } from '../required.ts';

export function listed<Item>(list: Item[], number: number, what: string) {
  return required(list[number - 1], `There is no ${what} ${number}.`);
}
