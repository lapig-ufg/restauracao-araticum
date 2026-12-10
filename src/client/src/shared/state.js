export function createApplicationState(initialState = {}) {
  let state = {
    descriptor: null,
    language: 'pt',
    activeLeftPanel: 'layers',
    rightPanelOpen: false,
    swipePanelOpen: false,
    climatePanelOpen: false,
    climateStyles: new Map(),
    expandedGroupIds: new Set(),
    visibleLayerIds: new Set(),
    visibleLimitIds: new Set(),
    selectedBasemapId: null,
    coordinateGridVisible: false,
    selectedFilterByLayer: new Map(),
    opacityByLayer: new Map(),
    ...initialState,
  };

  const listeners = new Set();

  function getState() {
    return state;
  }

  function setState(patch) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener(state));
  }

  function updateMap(key, itemKey, value) {
    const next = new Map(state[key]);
    next.set(itemKey, value);
    setState({ [key]: next });
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return {
    getState,
    setState,
    subscribe,

    setLayerVisibility(id, visible) {
      const visibleLayerIds = new Set(state.visibleLayerIds);
      if (visible) {
        visibleLayerIds.add(id);
        setState({ visibleLayerIds });
        return;
      }

      visibleLayerIds.delete(id);
      const climateStyles = new Map(state.climateStyles);
      climateStyles.delete(id);
      const climateGroup = state.descriptor.groups.find((group) =>
        group.idGroup === 'climate_adaptation'
      );
      const climatePanelOpen = state.climatePanelOpen &&
        climateGroup?.layers.some((layer) => visibleLayerIds.has(layer.idLayer));
      setState({ visibleLayerIds, climateStyles, climatePanelOpen: Boolean(climatePanelOpen) });
    },

    setLayerType(id, selectedType) {
      const groups =
        state.descriptor.groups.map(
          (group) => ({
            ...group,

            layers: group.layers.map(
              (layer) =>
                layer.idLayer === id
                  ? {
                    ...layer,
                    selectedType,
                  }
                  : layer
            ),
          })
        );

      setState({
        descriptor: {
          ...state.descriptor,
          groups,
        },
      });
    },

    setLimitVisibility(id, visible) {
      setState({
        visibleLimitIds:
          visible
            ? new Set([id])
            : new Set(),
      });
    },

    setLayerOpacity(id, opacity) {
      updateMap(
        'opacityByLayer',
        id,
        opacity
      );
    },

    setLayerFilter(id, filter) {
      updateMap(
        'selectedFilterByLayer',
        id,
        filter
      );
    },

    toggleGroup(id) {
      const expanded =
        new Set(
          state.expandedGroupIds
        );

      expanded.has(id)
        ? expanded.delete(id)
        : expanded.add(id);

      setState({
        expandedGroupIds:
          expanded,
      });
    },
  };
}

export function buildInitialState(descriptor, language = 'pt') {
  const visibleLayerIds = new Set();
  const visibleLimitIds = new Set();
  const expandedGroupIds = new Set();
  const selectedFilterByLayer = new Map();
  const opacityByLayer = new Map();

  descriptor.groups.forEach((group) => {
    if (group.groupExpanded) expandedGroupIds.add(group.idGroup);

    group.layers.forEach((layer) => {
      if (layer.visible) visibleLayerIds.add(layer.idLayer);
      const selectedType = layer.types.find(
        (type) => type.valueType === layer.selectedType
      ) || layer.types[0];

      opacityByLayer.set(layer.idLayer, selectedType?.opacity ?? 1);
      selectedFilterByLayer.set(
        layer.idLayer,
        selectedType?.filterSelected || selectedType?.filters?.[0]?.valueFilter || '1=1'
      );
    });
  });

  descriptor.limits.forEach((limit) => {
    if (limit.visible) visibleLimitIds.add(limit.valueType);
  });

  return {
    descriptor,
    language,
    activeLeftPanel: 'layers',
    rightPanelOpen: false,
    swipePanelOpen: false,
    expandedGroupIds,
    visibleLayerIds,
    visibleLimitIds,
    selectedBasemapId:
      descriptor.basemaps.find((item) => item.visible)?.valueType ||
      descriptor.basemaps[0]?.valueType || null,
    coordinateGridVisible:
      descriptor.coordinateGrid?.visible === true,
    selectedFilterByLayer,
    opacityByLayer,
  };
}
