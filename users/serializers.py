from rest_framework import serializers
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()

class UserSerializer(serializers.ModelSerializer):
    """Public profile. `role` and `reputation` are server-controlled (never client-settable)."""

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'role', 'reputation', 'created_at', 'last_login']
        read_only_fields = ['id', 'role', 'reputation', 'created_at', 'last_login']


class RegisterSerializer(serializers.Serializer):
    username = serializers.RegexField(
        r'^[\w.@+-]+$',
        min_length=3,
        max_length=150,
        error_messages={'invalid': 'Use letters, numbers and @/./+/-/_ only.'},
    )
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, min_length=8, max_length=128, trim_whitespace=False)

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('This username is already taken.')
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return value.lower()

    def validate(self, attrs):
        # Run Django's AUTH_PASSWORD_VALIDATORS (length, common passwords, similarity, numeric-only)
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError

        candidate = User(username=attrs['username'], email=attrs['email'])
        try:
            validate_password(attrs['password'], user=candidate)
        except DjangoValidationError as e:
            raise serializers.ValidationError({'password': list(e.messages)})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Custom token serializer that allows login with username OR email.
    """
    def validate(self, attrs):
        # Get the username field (could be username or email)
        username_or_email = attrs.get('username', '')
        
        # Check if it's an email (contains @)
        if '@' in username_or_email:
            qs = User.objects.filter(email__iexact=username_or_email)
            n = qs.count()
            if n == 1:
                attrs['username'] = qs.first().username
            elif n > 1:
                raise serializers.ValidationError(
                    {'username': 'Multiple accounts use this email; sign in with your username.'}
                )
        
        # Call parent validation
        return super().validate(attrs)
    
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['role'] = user.role
        return token





