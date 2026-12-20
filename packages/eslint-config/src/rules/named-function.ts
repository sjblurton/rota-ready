import type { Rule } from 'eslint';

type NodeOfType<Type extends Rule.Node['type']> = Extract<Rule.Node, { type: Type }>;
type FunctionDeclarationNode = NodeOfType<'FunctionDeclaration'>;
export type FunctionOrVariable = FunctionDeclarationNode | NodeOfType<'VariableDeclarator'>;
type FunctionValue = NodeOfType<'ArrowFunctionExpression'> | NodeOfType<'FunctionExpression'>;

function isFunction(node: object | null | undefined): node is FunctionValue {
  return (
    node !== null &&
    node !== undefined &&
    'type' in node &&
    (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression')
  );
}

type MaybeNamedFunctionDeclaration = Omit<FunctionDeclarationNode, 'id'> & { id: FunctionDeclarationNode['id'] | null };

function namedUnlessAnUnnamedDefaultExport(declaration: MaybeNamedFunctionDeclaration) {
  return declaration.id && { name: declaration.id.name, fn: declaration };
}

export function namedFunctionOf(node: FunctionOrVariable): { name: string; fn: object } | null {
  if (node.type === 'FunctionDeclaration') {
    return namedUnlessAnUnnamedDefaultExport(node);
  }
  if (node.id.type !== 'Identifier') {
    return null;
  }
  if (isFunction(node.init)) {
    return { name: node.id.name, fn: node.init };
  }
  const wrapped = node.init?.type === 'CallExpression' ? node.init.arguments[0] : undefined;
  return isFunction(wrapped) ? { name: node.id.name, fn: wrapped } : null;
}
