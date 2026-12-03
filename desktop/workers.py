from __future__ import annotations

import logging
from typing import Any, Callable

from PyQt6 import sip
from PyQt6.QtCore import QCoreApplication, QObject, QRunnable, Qt, QThreadPool, pyqtSignal, pyqtSlot

logger = logging.getLogger("examhub_desktop.workers")

# Keep strong references to active workers and relays until their queued GUI callback finishes.
_ACTIVE_TASKS: set[tuple["AsyncWorker", "_ResultRelay"]] = set()


def _is_alive(obj: QObject | None) -> bool:
    if obj is None:
        return True
    try:
        return not sip.isdeleted(obj)
    except Exception:
        return False


class TaskSignals(QObject):
    finished = pyqtSignal(object)
    error = pyqtSignal(object)


class _ResultRelay(QObject):
    """QObject living on the Qt GUI thread so signal delivery via QueuedConnection is always GUI-safe."""

    def __init__(
        self,
        worker: "AsyncWorker",
        on_success: Callable[[Any], None] | None,
        on_error: Callable[[Exception], None] | None,
        parent_guard: QObject | None,
    ) -> None:
        super().__init__()
        app = QCoreApplication.instance()
        if app is not None and self.thread() != app.thread():
            self.moveToThread(app.thread())
        self.worker = worker
        self.on_success = on_success
        self.on_error = on_error
        self.parent_guard = parent_guard

    def _release(self) -> None:
        _ACTIVE_TASKS.discard((self.worker, self))
        self.deleteLater()

    @pyqtSlot(object)
    def deliver_success(self, res: Any) -> None:
        try:
            if self.on_success and _is_alive(self.parent_guard):
                self.on_success(res)
        except Exception as exc:
            logger.exception("Error inside on_success UI callback: %s", exc)
        finally:
            self._release()

    @pyqtSlot(object)
    def deliver_error(self, exc: Any) -> None:
        try:
            if self.on_error and _is_alive(self.parent_guard):
                self.on_error(exc)
        except Exception as cb_exc:
            logger.exception("Error inside on_error UI callback: %s", cb_exc)
        finally:
            self._release()


class AsyncWorker(QRunnable):
    def __init__(self, fn: Callable[..., Any], *args: Any, **kwargs: Any) -> None:
        super().__init__()
        self.setAutoDelete(False)
        self.fn = fn
        self.args = args
        self.kwargs = kwargs
        self.signals = TaskSignals()

    def run(self) -> None:
        try:
            result = self.fn(*self.args, **self.kwargs)
            self.signals.finished.emit(result)
        except Exception as exc:
            logger.debug("Async task error: %s", exc)
            self.signals.error.emit(exc)


def run_async(
    fn: Callable[..., Any],
    *,
    on_success: Callable[[Any], None] | None = None,
    on_error: Callable[[Exception], None] | None = None,
    parent_guard: QObject | None = None,
    args: tuple[Any, ...] = (),
    kwargs: dict[str, Any] | None = None,
) -> AsyncWorker:
    """Dispatch callable on QThreadPool and marshal callbacks onto the Qt main GUI thread."""
    worker = AsyncWorker(fn, *args, **(kwargs or {}))
    relay = _ResultRelay(worker, on_success, on_error, parent_guard)
    _ACTIVE_TASKS.add((worker, relay))

    worker.signals.finished.connect(relay.deliver_success, Qt.ConnectionType.QueuedConnection)
    worker.signals.error.connect(relay.deliver_error, Qt.ConnectionType.QueuedConnection)
    QThreadPool.globalInstance().start(worker)
    return worker
