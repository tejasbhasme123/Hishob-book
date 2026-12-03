export function friendlyError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const message = error instanceof Error ? error.message : '';
  const known = [
    'A category with this name already exists.',
    'Expense not found.',
    'Transaction not found.',
    'Category not found.',
    'Default categories cannot be deleted.',
    'This category has linked expenses and cannot be deleted.',
    'This category has linked transactions and cannot be deleted.',
    'Confirm reclassification: changing this type reclassifies all past transactions in this category.',
    'This database requires a newer version of Hishob Book.',
  ];
  return known.includes(message) ? message : fallback;
}