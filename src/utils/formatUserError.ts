export function formatUserError(
  err: unknown,
  fallback = 'Не удалось выполнить действие',
): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const normalized = raw.toLowerCase();

  if (
    normalized.includes('request entity too large') ||
    normalized.includes('payload too large') ||
    normalized.includes('413')
  ) {
    return 'Слишком большой объём данных. Сократите текст полей и попробуйте снова.';
  }

  if (
    normalized.includes('failed to fetch') ||
    normalized.includes('networkerror') ||
    normalized.includes('load failed')
  ) {
    return 'Нет связи с сервером. Проверьте подключение и попробуйте ещё раз.';
  }

  if (normalized.includes('401') || normalized.includes('unauthorized')) {
    return 'Сессия истекла или требуется вход в аккаунт.';
  }

  if (normalized.includes('403') || normalized.includes('forbidden')) {
    return 'Недостаточно прав для выполнения этого действия.';
  }

  if (normalized.includes('404') || normalized.includes('not found')) {
    return 'Запрашиваемый ресурс не найден.';
  }

  return raw.trim() ? raw : fallback;
}