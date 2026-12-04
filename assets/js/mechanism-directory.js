/* The directory owns its presentation. Instance IDs and all readings come from the room. */
window.QBitsMechanismDirectory = (() => {
  function create(actions) {
    const byId = id => document.getElementById('directory-' + id);
    const page = document.getElementById('page-mechanisms');
    const rows = new Map();
    const visible = new Set();
    const list = byId('list'), search = byId('search'), typeFilter = byId('kind');
    const types={arm:'Brazos',assembler:'Acopladores',flight:'Drones',rail:'Rieles',belt:'Cintas',servo:'Servos',
      rotor:'Rotores',gripper:'Pinzas',battery:'Baterías',sensor:'Sensores',structure:'Estructuras',cutter:'Láseres',trajectory:'Trayectorias'};
    const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        const key = entry.target.dataset.key;
        if (entry.isIntersecting) visible.add(key);
        else visible.delete(key);
      }
    }, { root: list }) : null;
    let activeKey = null, view = 'list', folderKey = null;
    function put(id, value) {
      const el = byId(id);
      if (el.textContent !== value) el.textContent = value;
    }
    function filter() {
      const query = String(search.value || '').trim().toLocaleLowerCase('es');
      let count = 0;
      for (const row of rows.values()) {
        row.button.hidden = (!!typeFilter.value && !typeFilter.hidden && row.button.dataset.kind !== typeFilter.value) || (query !== '' && !row.name.textContent.toLocaleLowerCase('es').includes(query));
        if (!row.button.hidden) count++;
      }
      put('count', String(count));
      put('prompt', '');
      byId('empty').hidden = count > 0;
      put('empty', rows.size ? 'Sin coincidencias.' : 'Los mecanismos que coloques en la sala aparecerán aquí.');
    }
    function makeRow(item) {
      const folder = item.kind === 'folder', button = document.createElement('button');
      const thumb = document.createElement(folder ? 'canvas' : 'img');
      const copy = document.createElement('span'), name = document.createElement('strong'), status = document.createElement('small');
      button.type = 'button'; button.className = 'directory-row'; button.dataset.key = item.key;
      button.dataset.kind = item.kind; button.hidden = false;
      if (folder) {thumb.width = 144; thumb.height = 88;}
      else {thumb.src = 'assets/store/' + item.art + '.webp';thumb.alt = '';thumb.loading = 'lazy';thumb.decoding = 'async';}
      thumb.setAttribute('aria-hidden','true');
      copy.append(name, status); button.append(thumb, copy);
      const key = item.key;
      button.addEventListener('click', () => { if (rows.get(key)?.button === button) actions.choose(key); });
      list.append(button);
      if (observer) observer.observe(button);
      return {button, thumb, name, status, painted: !folder};
    }
    function reconcile(items, folder = null) {
      const nextKey = folder?.key || null;
      const changed = folderKey !== nextKey;
      if (changed) {search.value = ''; list.scrollTop = 0; editName(false);}
      folderKey = nextKey;
      byId('up').hidden = !folder;
      byId('edit').hidden = !folder;
      const previousType = changed ? '' : typeFilter.value;
      const kinds = new Set(folder ? Array.from(items.values(),item=>item.kind) : []);
      typeFilter.hidden = kinds.size < 2;
      typeFilter.replaceChildren();
      if (!typeFilter.hidden) for (const kind of ['',...kinds]) {
        const opt=document.createElement('option');opt.value=kind;opt.textContent=kind ? types[kind] : 'Todos';typeFilter.append(opt);
      }
      typeFilter.value = kinds.has(previousType) ? previousType : '';
      if (folder && document.activeElement !== byId('folder-name')) {
        byId('folder-name').value = folder.anchor.mood.mechanismName || '';
        byId('folder-name').placeholder = folder.defaultName;
      }
      put('heading', folder?.name || 'Mecanismos en sala');
      search.placeholder = folder ? 'Buscar componente' : 'Buscar mecanismo';
      search.setAttribute('aria-label', search.placeholder);
      list.setAttribute('aria-label', folder ? 'Componentes de '+folder.name : 'Mecanismos instalados');
      for (const [key, row] of rows) if (!items.has(key)) {
        observer?.unobserve(row.button); visible.delete(key); row.button.remove(); rows.delete(key);
      }
      for (const item of items.values()) {
        let row = rows.get(item.key);
        if (!row) { row = makeRow(item); rows.set(item.key, row); }
        row.name.textContent = item.name;
        row.button.setAttribute('aria-pressed', String(item.key === activeKey));
        if (item.kind === 'folder') {
          row.status.textContent = item.members.size + (item.members.size === 1 ? ' componente' : ' componentes');
          if (row.component !== item.groups) {row.component = item.groups; row.painted = false;}
        }
      }
      filter();
    }
    function present(item, next) {
      activeKey = item?.key || null; view = next;
      page.dataset.view = view;
      byId('prompt').hidden = true;
      byId('detail').hidden = !item || view === 'tools';
      byId('activity').hidden = view === 'settings';
      byId('controls').hidden = !['settings', 'tools'].includes(view);
      byId('controls').dataset.kind = item?.kind || '';
      put('type', view === 'tools' ? 'Herramientas y planos' : '');
      put('name', item?.name || '');
      byId('back').textContent = folderKey ? '‹ Componentes' : '‹ Directorio';
      byId('model').setAttribute('aria-label', item ? 'Montaje real de ' + item.name : 'Montaje de la sala');
      byId('overview').setAttribute('aria-pressed', String(view === 'detail'));
      byId('settings').setAttribute('aria-pressed', String(view === 'settings'));
      byId('tools').setAttribute('aria-pressed', String(view === 'tools'));
      for (const [key, row] of rows) row.button.setAttribute('aria-pressed', String(activeKey === key));
    }
    function commandAndSequence(command, phase) {
      const button = byId('command'), steps = byId('sequence');
      button.hidden = !command;
      if (command) {
        put('command', command.label); button.disabled = command.disabled;
        button.dataset.command = command.id; button.dataset.key = activeKey;
      }
      steps.hidden = phase === undefined;
      if (!steps.hidden) Array.from(steps.children).forEach((step, i) => {
        const current = i === phase ? 'step' : 'false';
        if (step.getAttribute('aria-current') !== current) step.setAttribute('aria-current', current);
      });
    }
    byId('command').addEventListener('click', () => {
      const button = byId('command');
      if (!button.disabled && button.dataset.key === activeKey) actions.command(activeKey, button.dataset.command);
    });
    function update(item, status, reading, location) {
      if (item?.key !== activeKey) return;
      put('status', status); put('reading', reading); put('location', location);
    }
    function rowStatus(key, value) {
      const el = rows.get(key)?.status;
      if (el && el.textContent !== value) el.textContent = value;
    }
    function nextThumb() {
      for (const [key, row] of rows) if (!row.painted && !row.button.hidden && (!observer || visible.has(key))) return {key, row};
      return null;
    }
    function editName(open=true) {
      byId('rename').hidden = !open;
      byId('edit').setAttribute('aria-expanded',String(open));
      if (open) {const input=byId('folder-name');input.focus({preventScroll:true});input.select?.();}
    }
    byId('edit').addEventListener('click',()=>editName(byId('rename').hidden));
    typeFilter.addEventListener('change',filter);
    byId('rename').addEventListener('submit',event=>{
      event.preventDefault();
      actions.rename(byId('folder-name').value);
      editName(false);byId('edit').focus({preventScroll:true});
    });
    byId('up').addEventListener('click',()=>actions.navigate('root'));
    search.value = '';
    search.addEventListener('input', filter);
    for (const [id, action] of [['overview','detail'], ['settings','settings'], ['tools','tools'], ['back','list'], ['locate','locate'], ['return','return']]) {
      byId(id).addEventListener('click', () => actions.navigate(action));
    }
    return {reconcile, present, editName, update, commandAndSequence, rowStatus, nextThumb, rows, model: byId('model'),
      isVisible(key) { return !observer || visible.has(key); },
      focus(id) { byId(id)?.focus({preventScroll:true}); },
      focusRow(key) { (rows.get(key)?.button || search).focus({preventScroll:true}); }};
  }

  // Fit every corner in the projection. Long belts and upright arms use the same rule.
  function viewOf(box, aspect, focal, room = null, vertices = null) {
    const center = ['x','y','z'].map(k => (box.min[k] + box.max[k]) / 2);
    const half = ['x','y','z'].map(k => (box.max[k] - box.min[k]) / 2);
    let yaw = .69, pitch = -.42;
    if (room) {
      if (center[0] > 0) yaw = -yaw;
      if (center[2] > 0) yaw = Math.PI - yaw;
    }
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const back = [sy*cp, -sp, cy*cp];
    const corners = vertices || [];
    if (!vertices) for (const x of [-half[0], half[0]]) for (const y of [-half[1], half[1]]) for (const z of [-half[2], half[2]]) {
      corners.push({x:center[0]+x, y:center[1]+y, z:center[2]+z});
    }
    const right = [cy,0,-sy], up = [sy*sp,cp,cy*sp];
    const dot = (v,axis) => (v.x-center[0])*axis[0]+(v.y-center[1])*axis[1]+(v.z-center[2])*axis[2];
    if (vertices) {
      for (const axis of [right,up]) {
        let lo=Infinity, hi=-Infinity;
        for (const v of vertices) {const value=dot(v,axis);lo=Math.min(lo,value);hi=Math.max(hi,value);}
        const shift=(lo+hi)/2; for (let i=0;i<3;i++) center[i]+=axis[i]*shift;
      }
    }
    let distance = .08;
    for (const v of corners) {
      const depth = dot(v,back);
      distance = Math.max(distance, depth + .055, depth + focal*Math.max(Math.abs(dot(v,right))/aspect, Math.abs(dot(v,up)))*(room ? 1.4 : 1.12));
    }
    const eye = center.map((v,i) => v + back[i]*distance);
    if (room) {
      const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
      eye[0] = clamp(eye[0], -room.width/2+.06, room.width/2-.06);
      eye[1] = clamp(eye[1], .07, room.height-.08);
      eye[2] = clamp(eye[2], -room.length/2+.06, room.length/2-.06);
      const [dx,dy,dz] = center.map((v,i) => v-eye[i]);
      yaw = Math.atan2(-dx,-dz); pitch = Math.atan2(dy,Math.hypot(dx,dz));
    }
    return {eye, yaw, pitch};
  }
  return {create, viewOf};
})();
