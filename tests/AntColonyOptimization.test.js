const { createSandbox, instrument, loadSource } = require('./harness');

const OLD_SRC = loadSource('task4.old.js');
const NEW_SRC = loadSource('task4.js');

async function bothVersions(testFn) {
  const oldOk = await testFn(OLD_SRC);
  const newOk = await testFn(NEW_SRC);
  return oldOk && newOk;
}

describe('antColonyOptimization', () => {
    test('antColonyOptimization_SinglePoint_ShouldCompleteWithInfinityLength', async () => {
    const ok = await bothVersions(async (src) => {
      const api = createSandbox(src);
      instrument(api);
      api.setPoints([{ rx: 0.5, ry: 0.5 }]);
      await api.sandbox.antColonyOptimization({ iterations: 1, antCount: 1 });
      return (
        api.getStatus() === 'Статус: завершено' &&
        api.getIsRunning() === false &&
        api.getBestLength() === Infinity
      );
    });
    expect(ok).toBe(true);
  });

  test('antColonyOptimization_WithPoints_ShouldUpdateBestLengthAndBestPath', async () => {
    const ok = await bothVersions(async (src) => {
      const api = createSandbox(src);
      instrument(api);
      api.setPoints([
        { rx: 0.1, ry: 0.1 },
        { rx: 0.5, ry: 0.5 },
        { rx: 0.9, ry: 0.1 },
      ]);
      await api.sandbox.antColonyOptimization({ iterations: 2, antCount: 2 });
      return api.getBestLength() !== Infinity && api.getBestPath().length === 3;
    });
    expect(ok).toBe(true);
  });

  test('antColonyOptimization_ManyPoints_ShouldFindPathThroughAllPoints', async () => {
    const ok = await bothVersions(async (src) => {
      const api = createSandbox(src);
      instrument(api);
      api.setPoints([
        { rx: 0.1, ry: 0.1 },
        { rx: 0.9, ry: 0.1 },
        { rx: 0.9, ry: 0.9 },
        { rx: 0.1, ry: 0.9 },
      ]);
      await api.sandbox.antColonyOptimization({ iterations: 1, antCount: 1 });
      const path = api.getBestPath();
      return path.length === 4 && Number.isFinite(api.getBestLength());
    });
    expect(ok).toBe(true);
  });

  test('antColonyOptimization_ZeroIterations_ShouldNotUpdateBestLength', async () => {
    const ok = await bothVersions(async (src) => {
      const api = createSandbox(src);
      instrument(api);
      api.setPoints([
        { rx: 0.1, ry: 0.1 },
        { rx: 0.9, ry: 0.9 },
      ]);
      api.setBestLength(Infinity);
      await api.sandbox.antColonyOptimization({ iterations: 0, antCount: 1 });
      return api.getBestLength() === Infinity;
    });
    expect(ok).toBe(true);
  });

  test('antColonyOptimization_OneIteration_ShouldFinishWithDoneStatus', async () => {
    const ok = await bothVersions(async (src) => {
      const api = createSandbox(src);
      instrument(api);
      api.setPoints([
        { rx: 0.1, ry: 0.1 },
        { rx: 0.9, ry: 0.9 },
      ]);
      await api.sandbox.antColonyOptimization({ iterations: 1, antCount: 1 });
      return api.getStatus() === 'Статус: завершено';
    });
    expect(ok).toBe(true);
  });

  test('antColonyOptimization_HugeQ_ShouldKeepBestLengthFinite', async () => {
    const ok = await bothVersions(async (src) => {
      const api = createSandbox(src);
      instrument(api);
      api.setPoints([
        { rx: 0.1, ry: 0.1 },
        { rx: 0.9, ry: 0.9 },
        { rx: 0.5, ry: 0.5 },
      ]);
      await api.sandbox.antColonyOptimization({ iterations: 1, antCount: 1, Q: 1e12 });
      return Number.isFinite(api.getBestLength());
    });
    expect(ok).toBe(true);
  });

  test('antColonyOptimization_SmallAlphaBeta_ShouldStillFindValidPath', async () => {
    const ok = await bothVersions(async (src) => {
      const api = createSandbox(src);
      instrument(api);
      api.setPoints([
        { rx: 0.2, ry: 0.2 },
        { rx: 0.8, ry: 0.2 },
        { rx: 0.5, ry: 0.8 },
      ]);
      await api.sandbox.antColonyOptimization({
        iterations: 1,
        antCount: 1,
        alpha: 0.1,
        beta: 0.1,
      });
      return api.getBestPath().length === 3 && Number.isFinite(api.getBestLength());
    });
    expect(ok).toBe(true);
  });

  test('antColonyOptimization_IsRunningDataFlow_ShouldBeTrueDuringRunAndFalseAfter', async () => {
  const ok = await bothVersions(async (src) => {
    const api = createSandbox(src);
    instrument(api);
    api.setPoints([
      { rx: 0.1, ry: 0.1 },
      { rx: 0.9, ry: 0.9 },
    ]);
    api.run('isAlgorithmRunning = false;');
    const promise = api.sandbox.antColonyOptimization({ iterations: 1, antCount: 1 });
    const during = api.getIsRunning();
    await promise;
    const after = api.getIsRunning();
    return during === true && after === false;
  });
  expect(ok).toBe(true);
});

  test('antColonyOptimization_DrawPath_ShouldBeCalledDuringRun', async () => {
  const ok = await bothVersions(async (src) => {
    const api = createSandbox(src);
    const inst = instrument(api);
    api.setPoints([
      { rx: 0.1, ry: 0.1 },
      { rx: 0.9, ry: 0.9 },
    ]);
    await api.sandbox.antColonyOptimization({ iterations: 1, antCount: 1 });
    return inst.getDrawPathCalls() >= 1;
  });
  expect(ok).toBe(true);
});

  test('antColonyOptimization_Run_ShouldTransitionStatusFromRunningToDone', async () => {
    const ok = await bothVersions(async (src) => {
      const api = createSandbox(src);
      instrument(api);
      api.setPoints([
        { rx: 0.1, ry: 0.1 },
        { rx: 0.9, ry: 0.9 },
      ]);
      const promise = api.sandbox.antColonyOptimization({ iterations: 1, antCount: 1 });
      const during = api.getStatus();
      await promise;
      const after = api.getStatus();
      return during === 'Статус: выполняется...' && after === 'Статус: завершено';
    });
    expect(ok).toBe(true);
  });
});