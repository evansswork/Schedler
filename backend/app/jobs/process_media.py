import asyncio
import logging
import time

from app.services.media import process_next

logger = logging.getLogger(__name__)


# Two workers: the next video downloads while the current one is converted. ffmpeg itself
# still runs one at a time (pipeline/normalize._ffmpeg_slot).
WORKERS = 2


async def _worker() -> int:
    count = 0
    while await process_next():
        count += 1
    return count


async def process_media_job() -> None:
    started = time.monotonic()
    count = sum(await asyncio.gather(*(_worker() for _ in range(WORKERS))))
    if count:
        logger.info("process_media: %d media in %.1fs", count, time.monotonic() - started)
