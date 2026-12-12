import type { Rule } from 'eslint';

type NodeOfType<Type extends Rule.Node['type']> = Extract<Rule.Node, { type: Type }>;
export type FunctionOrVariable = NodeOfType<'FunctionDeclaration'> | NodeOfType<'VariableDeclarator'>;
type FunctionValue = NodeOfType<'ArrowFunctionExpression'> | NodeOfType<'FunctionExpression'>;

function isFunction(node: object | null | undefined): node is FunctionValue {
  return (
    node !== null &&
    node !== undefined &&
    'type' in node &&
    (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression')
  );
}

export function namedFunctionOf(node: FunctionOrVariable): { name: string; fn: object } | null {
  if (node.type === 'FunctionDeclaration') return node.id && { name: node.id.name, fn: node };
  if (node.id.type !== 'Identifier') return null;
  if (isFunction(node.init)) return { name: node.id.name, fn: node.init };
  const wrapped = node.init?.type === 'CallExpression' ? node.init.arguments[0] : undefined;
  return isFunction(wrapped) ? { name: node.id.name, fn: wrapped } : null;
}
