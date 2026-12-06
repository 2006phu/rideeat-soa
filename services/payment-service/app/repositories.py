"""Repositories for Wallet and PaymentTransaction Persistence (Repository Pattern & Inheritance)."""

from typing import List, Optional
from sqlalchemy import desc, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from services.common.db.base import utc_now
from services.common.domain.base_repository import SqlAlchemyRepository
from services.common.exceptions import BusinessRuleViolationException, InsufficientBalanceException
from app.models import PaymentTransaction, TransactionStatus, TransactionType, Wallet


class WalletRepository(SqlAlchemyRepository[Wallet]):
    """Concrete repository managing Wallet persistence with atomic SQL balance updates."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, Wallet)

    async def save(self, entity: Wallet, commit: bool = True) -> Wallet:
        self._session.add(entity)
        if commit:
            await self._session.commit()
            await self._session.refresh(entity)
        else:
            await self._session.flush()
        return entity

    async def get_by_user_id(self, user_id: str) -> Optional[Wallet]:
        stmt = select(Wallet).where(Wallet.user_id == user_id)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_or_create_wallet(
        self,
        user_id: str,
        initial_balance: float = 500_000.0,
        commit: bool = True,
    ) -> Wallet:
        """Fetch user's wallet or provision a new wallet with initial balance."""
        wallet = await self.get_by_user_id(user_id)
        if wallet is None:
            wallet = Wallet(
                user_id=user_id,
                balance=initial_balance,
                holding_balance=0.0,
                currency="VND",
            )
            wallet = await self.save(wallet, commit=commit)
        return wallet

    async def atomic_deposit(
        self,
        user_id: str,
        amount: float,
        default_balance: float = 500_000.0,
        commit: bool = True,
    ) -> Wallet:
        """Atomically credit funds to a user's wallet in SQL to prevent lost updates."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Deposit amount must be strictly greater than 0 VND.",
                details={"amount": amount},
            )
        wallet = await self.get_or_create_wallet(
            user_id, initial_balance=default_balance, commit=commit
        )
        stmt = (
            update(Wallet)
            .where(Wallet.id == wallet.id)
            .values(balance=Wallet.balance + amount)
        )
        await self._session.execute(stmt)
        if commit:
            await self._session.commit()
        else:
            await self._session.flush()
        await self._session.refresh(wallet)
        return wallet

    async def atomic_hold(
        self, user_id: str, amount: float, commit: bool = True
    ) -> Wallet:
        """Atomically move funds from balance into holding_balance during active ride/order."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Hold amount must be strictly greater than 0 VND.",
                details={"amount": amount},
            )
        wallet = await self.get_or_create_wallet(user_id, commit=commit)
        stmt = (
            update(Wallet)
            .where(Wallet.id == wallet.id, Wallet.balance >= amount)
            .values(
                balance=Wallet.balance - amount,
                holding_balance=Wallet.holding_balance + amount,
            )
        )
        result = await self._session.execute(stmt)
        if (result.rowcount or 0) == 0:
            await self._session.refresh(wallet)
            raise InsufficientBalanceException(
                current_balance=wallet.balance,
                required_amount=amount,
            )
        if commit:
            await self._session.commit()
        else:
            await self._session.flush()
        await self._session.refresh(wallet)
        return wallet

    async def atomic_refund_hold(
        self, user_id: str, amount: float, commit: bool = True
    ) -> Wallet:
        """Atomically move held funds from holding_balance back to available balance on cancellation."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Refund hold amount must be strictly greater than 0 VND.",
                details={"amount": amount},
            )
        wallet = await self.get_or_create_wallet(user_id, commit=commit)
        stmt = (
            update(Wallet)
            .where(Wallet.id == wallet.id, Wallet.holding_balance >= amount)
            .values(
                balance=Wallet.balance + amount,
                holding_balance=Wallet.holding_balance - amount,
            )
        )
        result = await self._session.execute(stmt)
        if (result.rowcount or 0) == 0:
            await self._session.refresh(wallet)
            raise InsufficientBalanceException(
                current_balance=wallet.holding_balance,
                required_amount=amount,
            )
        if commit:
            await self._session.commit()
        else:
            await self._session.flush()
        await self._session.refresh(wallet)
        return wallet

    async def atomic_release_hold(
        self, user_id: str, amount: float, commit: bool = True
    ) -> Wallet:
        """Atomically release holding_balance upon trip/order completion payout."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Release amount must be strictly greater than 0 VND.",
                details={"amount": amount},
            )
        wallet = await self.get_or_create_wallet(user_id, commit=commit)
        stmt = (
            update(Wallet)
            .where(Wallet.id == wallet.id, Wallet.holding_balance >= amount)
            .values(
                holding_balance=Wallet.holding_balance - amount,
            )
        )
        result = await self._session.execute(stmt)
        if (result.rowcount or 0) == 0:
            await self._session.refresh(wallet)
            raise InsufficientBalanceException(
                current_balance=wallet.holding_balance,
                required_amount=amount,
            )
        if commit:
            await self._session.commit()
        else:
            await self._session.flush()
        await self._session.refresh(wallet)
        return wallet

    async def atomic_debit(
        self, user_id: str, amount: float, commit: bool = True
    ) -> Wallet:
        """Atomically debit funds from a user's wallet only if balance >= amount (prevents race condition)."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Debit amount must be strictly greater than 0 VND.",
                details={"amount": amount},
            )
        wallet = await self.get_or_create_wallet(user_id, commit=commit)
        stmt = (
            update(Wallet)
            .where(Wallet.id == wallet.id, Wallet.balance >= amount)
            .values(balance=Wallet.balance - amount)
        )
        result = await self._session.execute(stmt)
        if (result.rowcount or 0) == 0:
            await self._session.refresh(wallet)
            raise InsufficientBalanceException(
                current_balance=wallet.balance,
                required_amount=amount,
            )
        if commit:
            await self._session.commit()
        else:
            await self._session.flush()
        await self._session.refresh(wallet)
        return wallet


class PaymentTransactionRepository(SqlAlchemyRepository[PaymentTransaction]):
    """Concrete repository managing PaymentTransaction ledger records."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, PaymentTransaction)

    async def save(
        self, entity: PaymentTransaction, commit: bool = True
    ) -> PaymentTransaction:
        self._session.add(entity)
        if commit:
            await self._session.commit()
            await self._session.refresh(entity)
        else:
            await self._session.flush()
        return entity

    async def list_by_user(
        self, user_id: str, skip: int = 0, limit: int = 50
    ) -> List[PaymentTransaction]:
        stmt = (
            select(PaymentTransaction)
            .where(PaymentTransaction.user_id == user_id)
            .order_by(desc(PaymentTransaction.created_at))
            .offset(skip)
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def get_by_reference(
        self, reference_id: str, reference_type: Optional[str] = None
    ) -> Optional[PaymentTransaction]:
        stmt = select(PaymentTransaction).where(
            PaymentTransaction.reference_id == reference_id
        )
        if reference_type:
            stmt = stmt.where(PaymentTransaction.reference_type == reference_type)
        stmt = stmt.order_by(desc(PaymentTransaction.created_at))
        result = await self._session.execute(stmt)
        return result.scalars().first()

    async def get_payment_by_reference(
        self, reference_id: str, reference_type: Optional[str] = None
    ) -> Optional[PaymentTransaction]:
        """Fetch the original HOLD or PAYMENT ledger transaction for a ride or food order."""
        stmt = select(PaymentTransaction).where(
            PaymentTransaction.reference_id == reference_id,
            PaymentTransaction.transaction_type.in_(
                [TransactionType.HOLD.value, TransactionType.PAYMENT.value]
            ),
        )
        if reference_type:
            stmt = stmt.where(PaymentTransaction.reference_type == reference_type)
        stmt = stmt.order_by(desc(PaymentTransaction.created_at))
        result = await self._session.execute(stmt)
        return result.scalars().first()

    async def get_refund_by_reference(
        self, reference_id: str, reference_type: Optional[str] = None
    ) -> Optional[PaymentTransaction]:
        """Fetch the REFUND ledger transaction for a ride or food order if one was created."""
        stmt = select(PaymentTransaction).where(
            PaymentTransaction.reference_id == reference_id,
            PaymentTransaction.transaction_type == TransactionType.REFUND.value,
        )
        if reference_type:
            stmt = stmt.where(PaymentTransaction.reference_type == reference_type)
        stmt = stmt.order_by(desc(PaymentTransaction.created_at))
        result = await self._session.execute(stmt)
        return result.scalars().first()

    async def atomic_mark_refunded(self, tx_id: str, commit: bool = True) -> bool:
        """Atomically transition a HELD/SUCCESS payment transaction to REFUNDED."""
        stmt = (
            update(PaymentTransaction)
            .where(
                PaymentTransaction.id == tx_id,
                PaymentTransaction.transaction_type.in_(
                    [TransactionType.HOLD.value, TransactionType.PAYMENT.value]
                ),
                PaymentTransaction.status.in_(
                    [TransactionStatus.HELD.value, TransactionStatus.SUCCESS.value]
                ),
            )
            .values(
                status=TransactionStatus.REFUNDED.value,
                updated_at=utc_now(),
            )
        )
        result = await self._session.execute(stmt)
        if commit:
            await self._session.commit()
        else:
            await self._session.flush()
        return (result.rowcount or 0) > 0

    async def atomic_mark_settled(self, tx_id: str, commit: bool = True) -> bool:
        """Atomically transition a HELD/SUCCESS payment transaction to SETTLED (prevents double-payout)."""
        stmt = (
            update(PaymentTransaction)
            .where(
                PaymentTransaction.id == tx_id,
                PaymentTransaction.transaction_type.in_(
                    [TransactionType.HOLD.value, TransactionType.PAYMENT.value]
                ),
                PaymentTransaction.status.in_(
                    [TransactionStatus.HELD.value, TransactionStatus.SUCCESS.value]
                ),
            )
            .values(
                status=TransactionStatus.SETTLED.value,
                updated_at=utc_now(),
            )
        )
        result = await self._session.execute(stmt)
        if commit:
            await self._session.commit()
        else:
            await self._session.flush()
        return (result.rowcount or 0) > 0
