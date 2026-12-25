"""Local session history for coding agents.

Reads Claude Code transcripts (and Codex rollouts) into SQLite, redacts
secrets before insert, and answers questions about repeated actions and cost.
Inspired by Graham Helton's Atel. This package does not include Atel's code.
"""

__version__ = "0.1.0"
