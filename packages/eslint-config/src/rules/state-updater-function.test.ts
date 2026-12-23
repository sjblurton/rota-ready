import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { stateUpdaterFunction } from './state-updater-function.ts';

const readsOwnState = (state: string, setter: string) =>
  `${state} is the value from the last render, so two quick calls can set the same value. Pass ${setter} a function of the previous value instead.`;

const openState = 'const [open, setOpen] = useState(false);';

function componentWith(call: string, state = openState) {
  return `export function Panel({ next, items }) {
  ${state}
  return () => {
    ${call};
  };
}
`;
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('state-updater-function', stateUpdaterFunction, {
  valid: [
    ['a function of the previous value', 'setOpen((isOpen) => !isOpen)'],
    ['a function expression', 'setOpen(function toggle(isOpen) { return !isOpen; })'],
    ['a value', 'setOpen(true)'],
    ['a value from elsewhere', 'setOpen(!next)'],
    ['a property with the same name as the state', 'setOpen(next.open)'],
    ['an object key with the same name as the state', 'setOpen({ open: true })'],
    ['a parameter that shadows the state', 'items.forEach((open) => setOpen(open))'],
    ['a parameter that shadows the setter', 'items.forEach((setOpen) => setOpen(open))'],
    ['the state passed to another function', 'next(!open)'],
    ['a setter that is not from useState', 'setOpen(!open)', 'const [open, setOpen] = useStoredValue(false);'],
  ].map(([name = '', call = '', state]) => ({ name, code: componentWith(call, state) })),
  invalid: [
    { name: 'the opposite of the state', call: 'setOpen(!open)' },
    { name: 'the state itself', call: 'setOpen(open)' },
    { name: 'the state in a condition', call: 'setOpen(next ? true : open)' },
    {
      name: 'a number added to the state',
      call: 'setCount(count + 1)',
      state: 'const [count, setCount] = useState<number>(0);',
      message: readsOwnState('count', 'setCount'),
    },
    {
      name: 'a list built from the state',
      call: 'setPicked(picked.filter((item) => item !== next))',
      state: 'const [picked, setPicked] = useState(items);',
      message: readsOwnState('picked', 'setPicked'),
    },
    {
      name: 'an object spread from the state',
      call: 'setForm({ ...form, name: next })',
      state: 'const [form, setForm] = React.useState({});',
      message: readsOwnState('form', 'setForm'),
    },
    {
      name: 'a part of a destructured state',
      call: 'setRange({ start: end })',
      state: 'const [{ end }, setRange] = useState(next);',
      message: readsOwnState('end', 'setRange'),
    },
  ].map(({ name, call, state, message = readsOwnState('open', 'setOpen') }) => ({
    name,
    code: componentWith(call, state),
    errors: [{ message, line: 4 }],
  })),
});
