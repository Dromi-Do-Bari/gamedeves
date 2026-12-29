"""Start the requested mode, also allowing older builds in A/B tests."""


def enter(page, mode='play'):
    if page.locator('#launchpad').count():
        page.wait_for_function('!document.getElementById("launchpad").hidden || document.getElementById("title").classList.contains("failed")', polling=60, timeout=90000)
        assert not page.locator('#title.failed').count(), 'Boot failed'
        if mode:
            page.evaluate("id=>document.getElementById(id).click()", mode)
