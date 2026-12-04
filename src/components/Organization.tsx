import { createSignal, For } from 'solid-js';
import { snapshot, act } from '../api';
import { Modal } from './UI';
export function Organization(props: { onClose: () => void }) {
  const [name, setName] = createSignal('');
  const reorder = async (kind: 'agents' | 'channels', index: number, offset: number) => {
    const rows = [...(snapshot()?.[kind] || [])].sort(
      (a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt),
    );
    const target = index + offset;
    if (target < 0 || target >= rows.length) return;
    [rows[index], rows[target]] = [rows[target], rows[index]];
    await act('item.reorder', { kind, ids: rows.map((r) => r.id) });
  };
  return (
    <Modal title="Folders and order" onClose={props.onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act('folder.save', { name: name() })) setName('');
        }}
      >
        <label>
          Folder name
          <input
            required
            maxlength="80"
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </label>
        <button class="primary">Create folder</button>
      </form>
      <For each={snapshot()?.folders}>
        {(folder) => (
          <div class="setting-row">
            <strong>{folder.name}</strong>
            <button class="subtle" onClick={() => void act('folder.delete', { id: folder.id })}>
              Delete {folder.name}
            </button>
          </div>
        )}
      </For>
      <For each={['agents', 'channels'] as const}>
        {(kind) => (
          <section>
            <h3>{kind}</h3>
            <p>Drag to reorder, or use Move up/down. Folder changes save immediately.</p>
            <For
              each={[...(snapshot()?.[kind] || [])].sort(
                (a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt),
              )}
            >
              {(row, index) => (
                <div
                  class="settings-group"
                  draggable="true"
                  onDragStart={(e) =>
                    e.dataTransfer?.setData('text/plain', JSON.stringify({ kind, id: row.id }))
                  }
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={async (e) => {
                    e.preventDefault();
                    try {
                      const source = JSON.parse(e.dataTransfer?.getData('text/plain') || '{}');
                      if (source.kind !== kind) return;
                      const rows = [...(snapshot()?.[kind] || [])].sort(
                        (a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt),
                      );
                      const from = rows.findIndex((r) => r.id === source.id),
                        to = rows.findIndex((r) => r.id === row.id);
                      if (from < 0 || to < 0 || from === to) return;
                      const [item] = rows.splice(from, 1);
                      rows.splice(to, 0, item);
                      await act('item.reorder', { kind, ids: rows.map((r) => r.id) });
                    } catch {}
                  }}
                >
                  <strong>{row.name}</strong>
                  <label>
                    Folder for {row.name}
                    <select
                      value={row.folder || ''}
                      onChange={(e) =>
                        void act('item.move', { kind, id: row.id, folder: e.currentTarget.value })
                      }
                    >
                      <option value="">Not in a folder</option>
                      <For each={snapshot()?.folders}>
                        {(f) => <option value={f.id}>{f.name}</option>}
                      </For>
                    </select>
                  </label>
                  <div class="modal-actions">
                    <button
                      class="subtle"
                      disabled={index() === 0}
                      onClick={() => void reorder(kind, index(), -1)}
                    >
                      Move {row.name} up
                    </button>
                    <button
                      class="subtle"
                      disabled={index() === (snapshot()?.[kind].length || 0) - 1}
                      onClick={() => void reorder(kind, index(), 1)}
                    >
                      Move {row.name} down
                    </button>
                  </div>
                </div>
              )}
            </For>
          </section>
        )}
      </For>
    </Modal>
  );
}
