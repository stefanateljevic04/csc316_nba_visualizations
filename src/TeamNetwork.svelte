<script>
  import { ascending, descending, pointRadial, sort } from 'd3';
  import { topConnections } from './network-metrics.js';
  import { assistLinks } from './assist-explorer.js';
  import { connectionGeometry, splitArrow } from './network-geometry.js';
  import { placeConnectionLabels } from './network-labels.js';

  let { team, network, minimum, strokeWidth, strokeColor = null, focusId = null, comparison = false, scene = 0, showAll = false, interactive = true, pinnedId = $bindable(null), partnerId = null, direction = 'both', onselect = null } = $props();
  const height = 386;
  let plotWidth = $state(0);
  let plotHeight = $state(0);
  // Match the drawing to the available plot area, keeping portraits circular.
  let width = $derived(comparison && plotHeight > 0 ? Math.max(520, plotWidth * height / plotHeight) : 520);
  let portraitRadius = $derived(comparison ? 24 + Math.min(6, Math.max(0, width - 750) / 25) : 24);
  let portraitScale = $derived(portraitRadius / 24);

  let hoveredId = $state(null);
  let focusedId = $state(null);
  let portraits = $state(new Set());

  let players = $derived(sort(network.nodes, (a, b) =>
    descending(a.ast, b.ast) || ascending(a.name, b.name)
  ).map((player, index, roster) => {
    const [x, y] = pointRadial(index * Math.PI * 2 / roster.length, 1);
    return {
      ...player,
      x: width / 2 + x * (comparison ? width / 2 - 75 : 189),
      y: height / 2 + y * 139,
      label: player.name.split(' ').at(-1),
      initials: player.name.split(' ').map((part) => part[0]).join(''),
      labelAbove: comparison && scene === 3 && pinnedId === 1628973 && direction === 'made' && player.id === pinnedId,
    };
  }));
  let byId = $derived(new Map(players.map((player) => [player.id, player])));
  let links = $derived(network.links.filter((link) => link.ast >= minimum));
  // Story highlights stay fixed until a portrait opens Explore players.
  let activeId = $derived(interactive ? pinnedId ?? ((!comparison || scene === 3) ? hoveredId ?? focusedId : null) ?? focusId : focusId);
  let exploring = $derived(comparison && scene === 3);
  let active = $derived(byId.get(activeId));
  let incoming = $derived(active ? links.filter((link) => link.target === active.id) : []);
  let outgoing = $derived(active ? links.filter((link) => link.source === active.id) : []);
  let focusedLinks = $derived(active ? assistLinks(links, active.id,
    comparison && pinnedId != null ? direction : 'both', comparison && pinnedId != null ? partnerId : null) : []);
  let focusedKeys = $derived(new Set(focusedLinks.map(link => `${link.source}-${link.target}`)));
  let connected = $derived(new Set([
    ...focusedLinks.map((link) => link.source), ...focusedLinks.map((link) => link.target),
  ]));
  let strongest = $derived(Math.max(...network.links.map(link => link.ast)));
  let topFive = $derived(new Set(topConnections(network).map(link => `${link.source}-${link.target}`)));
  let storyLinks = $derived(network.links.filter(link => scene === 1 ? link.ast === strongest : topFive.has(`${link.source}-${link.target}`)));
  let repeatedPlayers = $derived(new Set(storyLinks.flatMap(link => [link.source, link.target])));
  function storyPlayer(player) {
    return scene === 0 ? player.ast >= 5 : repeatedPlayers.has(player.id);
  }
  function storyLink(link) {
    return scene === 1 ? link.ast === strongest : scene === 2 && topFive.has(`${link.source}-${link.target}`);
  }
  const key = link => `${link.source}-${link.target}`;
  // In the story maps, each view draws only the connections it is about; the rest appear on request.
  let visibleLinks = $derived(!comparison || showAll ? links
    : active ? links.filter(link => focusedKeys.has(key(link)))
    : scene === 0 || exploring ? links : storyLinks);

  let geometryCache = $derived({ players, routes: new Map() });
  function geometry(link, isolated, highlighted, weight) {
    const fan = comparison && scene === 3 && pinnedId === 1628973 && direction === 'made' && partnerId == null && link.source === pinnedId;
    const cacheKey = `${key(link)}-${isolated}-${highlighted}-${weight}-${fan}`;
    if (!geometryCache.routes.has(cacheKey)) {
      geometryCache.routes.set(cacheKey, connectionGeometry(byId.get(link.source), byId.get(link.target), {
        width, height, radius: portraitRadius, isolated, fan, avoidLabels: highlighted || !comparison, strokeWidth: weight, players,
      }));
    }
    return geometryCache.routes.get(cacheKey);
  }
  let storyCountLabels = $derived.by(() => {
    if (!comparison || active || (scene !== 1 && scene !== 2)) return new Map();
    const entries = visibleLinks.filter(storyLink).map(link => ({
      key: key(link), value: link.ast, strokeWidth: strokeWidth(link.ast),
      preferOnLine: link.source === 1628973 && link.target === 1628404,
      route: geometry(link, false, true, strokeWidth(link.ast)),
    }));
    return placeConnectionLabels(entries, { players, radius: portraitRadius, width, height });
  });

  function toggle(id, keyboard = false) {
    if (!interactive) return;
    hoveredId = null;
    if (onselect) onselect(pinnedId === id ? null : id, { keyboard });
    else pinnedId = pinnedId === id ? null : id;
  }

  function reset() {
    if (onselect) onselect(null);
    else pinnedId = null;
    hoveredId = null;
    focusedId = null;
  }
</script>

<article class="team-card" style:--team={team.color} style:--team-light={team.light}>
  <header class="team-header">
    <div>
      <p class="team-city">{team.city}</p>
      <h3>{team.name}</h3>
    </div>
    <span class="team-code">{team.id}</span>
  </header>
  {#if !comparison}<dl class="scoreboard">
    <div><dt>Assist pairs</dt><dd>{network.summary.assist_pairs}</dd></div>
    <div><dt>Players with 5+ assists</dt><dd>{network.summary.players_5plus_ast}</dd></div>
    <div><dt>Tracked assists</dt><dd>{network.summary.total_ast}</dd></div>
  </dl>{/if}

  <div class="graph" bind:clientWidth={plotWidth} bind:clientHeight={plotHeight}>
    {#if !comparison}<p class="graph-caption">
      <span>{links.length} of {network.links.length} connections shown</span>
      {#if pinnedId !== null}
        <button class="text-button" onclick={reset}>Clear selection</button>
      {/if}
    </p>{/if}
    <svg viewBox="0 0 {width} {height}" role="group" aria-label="{team.city} {team.name} directed assist network">
      <defs>
        {#each players as player (player.id)}
          <clipPath id="{team.id}-portrait-{player.id}">
            <circle r={portraitRadius} />
          </clipPath>
        {/each}
      </defs>

      {#if !comparison}<g class="court" transform="scale({width / 520} 1)" aria-hidden="true">
        <rect x="18" y="22" width="484" height="342" rx="5" />
        <path d="M260 22V364 M18 150H100V236H18 M502 150H420V236H502
                 M18 56H43 A143 143 0 0 1 43 330H18
                 M502 56H477 A143 143 0 0 0 477 330H502" />
        <circle cx="260" cy="193" r="48" />
        <circle cx="100" cy="193" r="43" />
        <circle cx="420" cy="193" r="43" />
      </g>{/if}

      <g aria-hidden="true">
        {#each sort(visibleLinks, link => active && focusedKeys.has(`${link.source}-${link.target}`) ? 100 + link.ast : link.ast) as link (`${link.source}-${link.target}`)}
          {@const highlighted = active ? focusedKeys.has(`${link.source}-${link.target}`) : comparison && storyLink(link)}
          {@const isolated = comparison && pinnedId != null && partnerId != null && highlighted}
          {@const weight = strokeWidth(link.ast) + (isolated ? 1.5 : 0)}
          {@const route = geometry(link, isolated, highlighted, weight)}
          {@const color = isolated ? team.id === 'NYK' ? 'var(--orange-text)' : 'var(--sas)' : strokeColor?.(link.ast) ?? team.color}
          {@const arrow = !comparison || highlighted ? splitArrow(route, { length: isolated ? 12 : 10, width: 10, strokeWidth: weight }) : null}
          <g class="connection-edge" class:highlighted class:dimmed={(active || comparison) && !highlighted}>
          <path class="connection" style:opacity={1}
            class:pair-focus={isolated}
            data-source={link.source} data-target={link.target} data-assists={link.ast}
            d={arrow?.shaft.path ?? route.path} style:stroke={color} stroke-width={weight} stroke-linecap="butt">
            <title>{byId.get(link.source).name} → {byId.get(link.target).name}: {`${link.ast} ${link.ast === 1 ? 'assist' : 'assists'}`}</title>
          </path>
          {#if arrow}<path class="connection-arrow" d={arrow.headPath} style:fill={color} stroke="none" />{/if}
          </g>
          {#if comparison && ((!active && storyLink(link)) || (pinnedId != null && partnerId != null && highlighted))}
            {@const label = storyCountLabels.get(key(link)) ?? route.label}
            <text class="comparison-edge-count" class:isolated-count={isolated} class:on-arrow-count={storyCountLabels.has(key(link)) && link.source === 1628973 && link.target === 1628404} data-source={link.source} data-target={link.target} style:fill={color} x={label[0]} y={label[1]} text-anchor="middle" dominant-baseline="central">{link.ast}</text>
          {/if}
        {/each}
      </g>

      {#each players as player (player.id)}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (tabindex is only set when the role is button.) -->
        <g class="player" class:active={player.id === activeId} class:static={!interactive}
          class:story-emphasis={comparison && !exploring && !active && storyPlayer(player)}
          class:dimmed={active ? player.id !== activeId && !connected.has(player.id) : comparison && !exploring && !storyPlayer(player)}
          transform="translate({player.x} {player.y})" role={interactive ? 'button' : null} tabindex={interactive ? 0 : null} data-player-id={player.id}
          aria-label="{player.name}, {player.ast} assists made and {player.ast_received} received"
          aria-pressed={interactive ? pinnedId === player.id : null}
          onpointerenter={() => { if (interactive) hoveredId = player.id; }}
          onpointerleave={() => { hoveredId = null; }}
          onfocus={() => { focusedId = player.id; }}
          onblur={() => { focusedId = null; }}
          onclick={() => toggle(player.id)}
          onkeydown={(event) => {
            if (!interactive) return;
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              toggle(player.id, true);
            } else if (event.key === 'Escape') {
              reset();
            }
          }}>
          <title>{player.name}: {player.ast} assists made · {player.ast_received} received</title>
          <ellipse cx="0" cy="4" rx={portraitRadius + 8} ry={portraitRadius + 10} fill="transparent" />
          <circle class="portrait" r={portraitRadius} />
          {#if !portraits.has(player.id)}
            <text class="initials" text-anchor="middle" y="4">{player.initials}</text>
          {/if}
          <image href="https://cdn.nba.com/headshots/nba/latest/260x190/{player.id}.png"
            x={-36.5 * portraitScale} y={-23 * portraitScale} width={73 * portraitScale} height={53 * portraitScale} clip-path="url(#{team.id}-portrait-{player.id})"
            onload={() => { portraits = new Set([...portraits, player.id]); }} />
          <circle class="portrait-ring" r={portraitRadius} />
          <text class="player-label" text-anchor="middle" y={player.labelAbove ? Math.max(18, player.y - portraitRadius - 10) - player.y : portraitRadius + 14}>{player.label}</text>
        </g>
      {/each}
    </svg>
  </div>

  {#if !comparison}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard access to the pinned, scrollable details.) -->
  <div class="player-details" role="region" aria-label="{team.name} player details"
    aria-live="polite" tabindex={pinnedId !== null ? 0 : undefined}>
    {#if active}
      <p class="details-heading">{active.name}</p>
      <p class="details-note">{active.ast} assists made · {active.ast_received} received in the series</p>
      <div class="detail-grid">
        {#each [{ label: 'Assisted', rows: outgoing, teammate: 'target' }, { label: 'Assisted by', rows: incoming, teammate: 'source' }] as group (group.label)}
          <div>
            <h4>{group.label}</h4>
            {#if group.rows.length}
              <ul>
                {#each group.rows as link (link[group.teammate])}
                  <li><span>{byId.get(link[group.teammate]).name}</span><strong>{link.ast}</strong></li>
                {/each}
              </ul>
            {:else}
              <p class="details-note">No connections at this filter.</p>
            {/if}
          </div>
        {/each}
      </div>
    {:else}
      <p class="details-heading">Explore a player</p>
      <p class="details-note">Hover for connections. Select a player to keep them open.</p>
    {/if}
  </div>
  {/if}
</article>
