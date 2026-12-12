import React from 'react';

const labels: Record<string, string> = {
  title: '标题', category: '分类', tags: '标签', mastery: '掌握度', difficulty: '难度',
  source: '来源', url: '原题链接', statement: '题面', editorial: '题解', testCases: '测试样例',
  complexity: '复杂度', language: '语言', summary: '摘要', content: '说明', code: '模板代码',
  type: '类型', date: '日期', problems: '题目列表', reflection: '复盘',
};

function equal(a: unknown, b: unknown) {
  return a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));
}

// Workspaces are keyed by vault and document ID. Only edited fields need local state.
export function useDraft<T extends object>(disk: T) {
  type Key = keyof T;
  type Change = { base: T[Key]; value: T[Key] };
  const [changes, setChanges] = React.useState(new Map<Key, Change>());
  const patch: Partial<T> = {};
  const conflicts: Key[] = [];
  for (const [key, change] of changes) {
    patch[key] = change.value;
    if (!equal(change.base, disk[key]) && !equal(change.value, disk[key])) conflicts.push(key);
  }

  // A matching external write (including our own watcher echo) settles the edit.
  React.useEffect(() => {
    setChanges((prev) => {
      let next = prev;
      for (const [key, change] of prev) {
        if (!equal(change.value, disk[key])) continue;
        if (next === prev) next = new Map(prev);
        next.delete(key);
      }
      return next;
    });
  }, [disk]);

  function edit<K extends Key>(key: K, action: React.SetStateAction<T[K]>) {
    setChanges((prev) => {
      const next = new Map(prev);
      const change = prev.get(key);
      const value = typeof action === 'function'
        ? (action as (old: T[K]) => T[K])(change ? change.value as T[K] : disk[key])
        : action;
      if (equal(value, disk[key])) next.delete(key);
      else next.set(key, { base: change ? change.base : disk[key], value });
      return next;
    });
  }

  // Saving may normalize whitespace. Acknowledge only the submitted edits,
  // rebasing any typing that happened while the IPC request was in flight.
  function acknowledge(saved: T) {
    setChanges((prev) => {
      const next = new Map(prev);
      for (const [key, submitted] of changes) {
        const current = prev.get(key);
        if (!current || current === submitted || equal(current.value, saved[key])) next.delete(key);
        else next.set(key, { ...current, base: saved[key] });
      }
      return next;
    });
  }

  const notices = conflicts.map((key) => (
    <div key={String(key)} role="alert" className="flex items-center gap-3 px-4 py-2 text-xs bg-amber-500/15">
      <span>「{labels[String(key)] || String(key)}」也在外部改过，请选择要保存的版本。</span>
      <button type="button" className="underline" onClick={() => setChanges((prev) => {
        const change = prev.get(key);
        return change ? new Map(prev).set(key, { ...change, base: disk[key] }) : prev;
      })}>保留本地</button>
      <button type="button" className="underline" onClick={() => edit(key, disk[key])}>采用磁盘</button>
    </div>
  ));

  return {
    values: { ...disk, ...patch }, patch, edit, acknowledge, notices,
    dirty: changes.size > 0, conflicted: conflicts.length > 0,
  };
}

export function useSave(dirtyRef: React.MutableRefObject<boolean>, dirty: boolean) {
  React.useLayoutEffect(() => {
    dirtyRef.current = dirty;
    return () => { dirtyRef.current = false; };
  }, [dirtyRef, dirty]);
  const [saving, setSaving] = React.useState(false);
  const busy = React.useRef(false);
  async function save(write: () => Promise<void>) {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    try {
      await write();
      return true;
    } catch (err) {
      window.alert(`保存失败，已保留本地修改。\n${String(err)}`);
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return { saving, save };
}
