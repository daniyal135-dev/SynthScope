from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth import get_user_model
from django.db import IntegrityError, connection
from django.http import JsonResponse
from django.views.decorators.http import require_GET

from .serializers import CustomTokenObtainPairSerializer, RegisterSerializer, UserSerializer

User = get_user_model()


@require_GET
def health_check(request):
    """JSON health — DB reachable + users table (no auth). Use for Railway / Postman."""
    checks = {}
    errors = []
    try:
        connection.ensure_connection()
        checks["database_connection"] = "ok"
    except Exception as e:
        checks["database_connection"] = "failed"
        errors.append({"step": "ensure_connection", "error": type(e).__name__})

    if checks.get("database_connection") == "ok":
        try:
            User.objects.exists()
            checks["users_query"] = "ok"
        except Exception as e:
            checks["users_query"] = "failed"
            errors.append({"step": "users_query", "error": type(e).__name__})

    ok = (
        checks.get("database_connection") == "ok"
        and checks.get("users_query") == "ok"
    )
    payload = {"status": "ok" if ok else "error", "checks": checks}
    if errors:
        payload["errors"] = errors
    return JsonResponse(payload, status=200 if ok else 503)


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    throttle_scope = 'auth'


class RegisterView(generics.GenericAPIView):
    """POST /api/auth/register/ {username, email, password} -> 201 with the public profile."""

    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = 'auth'

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        if not serializer.is_valid():
            errors = serializer.errors
            # one readable message for the frontend + the field errors
            first_field, first_msgs = next(iter(errors.items()))
            msg = first_msgs[0] if isinstance(first_msgs, list) and first_msgs else str(first_msgs)
            return Response({'error': str(msg), **errors}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = serializer.save()
        except IntegrityError:
            return Response({'error': 'Username or email is already registered.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


register = RegisterView.as_view()


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def profile(request):
    serializer = UserSerializer(request.user)
    return Response(serializer.data)